//! Present a global segment index to the player without rewriting a fragmented recording.
//! Without it the browser can request every movie fragment before displaying the first frame.

use std::io::{Read, Seek, SeekFrom};
use std::time::{Duration, Instant};

const MAX_FRAGMENTS: usize = 16_384;
const HEADER_BYTES: usize = 8192;
const SIDX_HEADER: usize = 40;
const TFRA_ENTRY: usize = 19;
const REFERENCE_BYTES: usize = 12;
const MOOF_RELATIVE_DEFAULTS: u32 = 0x020038;
const FIRST_SAMPLE_FLAGS: u32 = 0x004;
const SAMPLE_DURATION: u32 = 0x100;
const SAMPLE_SIZE: u32 = 0x200;
const COMPOSITION_OFFSET: u32 = 0x800;

pub(super) struct FragmentIndex {
    pub prefix: bytes::Bytes,
    pub inserted: u64,
    pub length: u64,
}

fn word(data: &[u8], offset: usize) -> Option<u32> {
    Some(u32::from_be_bytes(
        data.get(offset..offset + 4)?.try_into().ok()?,
    ))
}

fn wide(data: &[u8], offset: usize) -> Option<u64> {
    Some(u64::from_be_bytes(
        data.get(offset..offset + 8)?.try_into().ok()?,
    ))
}

fn take_box<'a>(data: &mut &'a [u8], name: &[u8; 4]) -> Option<&'a [u8]> {
    let size = word(data, 0)? as usize;
    if data.get(4..8)? != name {
        return None;
    }
    let body = data.get(8..size)?;
    *data = &data[size..];
    Some(body)
}

fn child<'a>(mut data: &'a [u8], name: &[u8; 4]) -> Option<&'a [u8]> {
    while !data.is_empty() {
        let kind = data.get(4..8)?.try_into().ok()?;
        let body = take_box(&mut data, kind)?;
        if kind == name {
            return Some(body);
        }
    }
    None
}

struct Track {
    id: u32,
    scale: u32,
    start: u64,
    next: u64,
    entries: Vec<u8>,
    sequential: bool,
}

impl Track {
    fn parse(trak: &[u8]) -> Option<Self> {
        let tkhd = child(trak, b"tkhd")?;
        let mdhd = child(child(trak, b"mdia")?, b"mdhd")?;
        if *tkhd.first()? != 0 || *mdhd.first()? != 0 {
            return None;
        }
        let id = word(tkhd, 12)?;
        let scale = word(mdhd, 12)?;
        (id > 0 && scale > 0).then(|| Self {
            id,
            scale,
            start: 0,
            next: 0,
            entries: Vec::new(),
            sequential: true,
        })
    }

    fn append(&mut self, mut traf: &[u8], payload: u32, size: u32, last: bool) -> Option<u32> {
        let tfhd = take_box(&mut traf, b"tfhd")?;
        let tfdt = take_box(&mut traf, b"tfdt")?;
        let trun = take_box(&mut traf, b"trun")?;
        // Our muxer uses moof-relative data offsets. Absolute offsets would move with the prefix.
        if !traf.is_empty()
            || tfhd.len() != 20
            || word(tfhd, 0)? != MOOF_RELATIVE_DEFAULTS
            || word(tfhd, 4)? != self.id
            || word(tfdt, 0)? != 1 << 24
        {
            return None;
        }
        let time = wide(tfdt, 4)?;
        let flags = word(trun, 0)?;
        let count = word(trun, 4)?;
        let data_offset = word(trun, 8)?;
        let fields = FIRST_SAMPLE_FLAGS | SAMPLE_DURATION | SAMPLE_SIZE | COMPOSITION_OFFSET;
        if time != self.next || count == 0 || flags & !fields != 1 || data_offset != payload {
            return None;
        }
        let (start, first) = if flags & FIRST_SAMPLE_FLAGS != 0 {
            (16, word(trun, 12)?)
        } else {
            (12, word(tfhd, 16)?)
        };
        // Each index entry promises that seeking here can start with a sync sample.
        if first & 0x10000 != 0 {
            return None;
        }
        let stride = 4 * (flags >> 8).count_ones() as usize;
        let samples = trun.get(start..)?;
        if samples.len() != stride.checked_mul(count as usize)? {
            return None;
        }
        if self.entries.is_empty() && flags & COMPOSITION_OFFSET != 0 {
            self.start = word(samples, stride - 4)? as u64;
        }
        let total = |field: u32, default_offset| {
            if flags & field == 0 {
                return word(tfhd, default_offset)?.checked_mul(count);
            }
            let column = if field == SAMPLE_SIZE && flags & SAMPLE_DURATION != 0 {
                4
            } else {
                0
            };
            samples
                .chunks_exact(stride)
                .try_fold(0u32, |n, sample| n.checked_add(word(sample, column)?))
        };
        let duration = if last && flags & COMPOSITION_OFFSET != 0 {
            // B-frames can finish out of decode order. The final boundary is the latest
            // presentation timestamp plus the muxer's last packet duration.
            let mut dts = 0u32;
            let mut latest = 0;
            let mut step = word(tfhd, 8)?;
            for sample in samples.chunks_exact(stride) {
                if flags & SAMPLE_DURATION != 0 {
                    step = word(sample, 0)?;
                }
                latest = latest.max(dts.checked_add(word(sample, stride - 4)?)?);
                dts = dts.checked_add(step)?;
            }
            latest.checked_add(step)?.checked_sub(self.start as u32)?
        } else {
            total(SAMPLE_DURATION, 8)?
        };
        let bytes = total(SAMPLE_SIZE, 12)?;
        if bytes == 0 {
            return None;
        }
        self.reference(size, duration)?;
        payload.checked_add(bytes)
    }

    fn reference(&mut self, size: u32, duration: u32) -> Option<()> {
        if duration == 0 || !(1..=i32::MAX as u32).contains(&size) {
            return None;
        }
        // With sequential input, FFmpeg must find audio within its 5 MB / 5 s probe.
        // A long video run can otherwise shift the start time by the B-frame delay.
        self.sequential &=
            size <= 4_000_000 && u64::from(duration) * 1000 <= u64::from(self.scale) * 4500;
        self.next = self.next.checked_add(u64::from(duration))?;
        self.entries.extend(size.to_be_bytes());
        self.entries.extend(duration.to_be_bytes());
        self.entries.extend(0x80000000_u32.to_be_bytes());
        Some(())
    }

    fn write(&self, prefix: &mut Vec<u8>, following: usize) {
        let size = SIDX_HEADER + self.entries.len();
        prefix.extend((size as u32).to_be_bytes());
        prefix.extend(b"sidx");
        prefix.extend(0x01000000_u32.to_be_bytes());
        prefix.extend(self.id.to_be_bytes());
        prefix.extend(self.scale.to_be_bytes());
        prefix.extend(self.start.to_be_bytes());
        prefix.extend(((following * size) as u64).to_be_bytes());
        prefix.extend(((self.entries.len() / REFERENCE_BYTES) as u32).to_be_bytes());
        prefix.extend(&self.entries);
    }
}

fn header<'a>(file: &mut (impl Read + Seek), offset: u64, buf: &'a mut [u8]) -> Option<&'a [u8]> {
    file.seek(SeekFrom::Start(offset)).ok()?;
    let read = file.read(buf).ok()?;
    Some(&buf[..read])
}

// Closed files already contain the fragment boundaries. Only the last duration is absent
// from the table, so validate both ends against the muxer layout and skip the middle seeks.
fn indexed_tail(
    file: &mut (impl Read + Seek),
    tracks: &mut [Track],
    first: u64,
    second: u64,
    length: u64,
) -> Option<(u64, u64)> {
    let mut bytes = [0; 16];
    let footer = header(file, length.checked_sub(16)?, &mut bytes)?;
    if footer.get(..12)? != b"\0\0\0\x10mfro\0\0\0\0" {
        return Some((second, length));
    }
    let size = word(footer, 12)? as usize;
    if size > 24 + tracks.len() * (24 + MAX_FRAGMENTS * TFRA_ENTRY) {
        return None;
    }
    let end = length.checked_sub(size as u64)?;
    if end <= second {
        return None;
    }
    let mut buffer = vec![0; size];
    file.seek(SeekFrom::Start(end)).ok()?;
    file.read_exact(&mut buffer).ok()?;
    let mut trailer = buffer.as_slice();
    let mut data = take_box(&mut trailer, b"mfra")?;
    if !trailer.is_empty() {
        return None;
    }
    let mut reference = None;
    let mut last = second;
    for track in tracks {
        let table = take_box(&mut data, b"tfra")?;
        let count = word(table, 12)? as usize;
        let rows = table.get(16..)?;
        if word(table, 0)? != 1 << 24
            || word(table, 4)? != track.id
            || word(table, 8)? != 0
            || !(2..=MAX_FRAGMENTS).contains(&count)
            || rows.len() != count * TFRA_ENTRY
        {
            return None;
        }
        let offsets = *reference.get_or_insert(rows);
        if rows.len() != offsets.len() {
            return None;
        }
        let mut previous = first;
        for (i, row) in rows.chunks_exact(TFRA_ENTRY).enumerate() {
            let time = wide(row, 0)?;
            let offset = wide(row, 8)?;
            // Both tracks must start at the first sample of the same moof.
            if offset >= end
                || offset != wide(offsets, i * TFRA_ENTRY + 8)?
                || row[16..] != [1, 1, 1]
            {
                return None;
            }
            if i == 0 {
                if time != track.start || offset != first {
                    return None;
                }
            } else if i == 1 {
                if time != track.start.checked_add(track.next)? || offset != second {
                    return None;
                }
            } else {
                let size = offset.checked_sub(previous)?;
                let duration = time.checked_sub(track.start.checked_add(track.next)?)?;
                track.reference(size.try_into().ok()?, duration.try_into().ok()?)?;
            }
            previous = offset;
        }
        last = previous;
    }
    (data == footer).then_some((last, end))
}

struct Fragments {
    prefix: Vec<u8>,
    tracks: Vec<Track>,
    end: u64,
}

fn read_fragments(
    file: &mut (impl Read + Seek),
    length: u64,
    allow_scan: bool,
) -> Option<Fragments> {
    let started = Instant::now();
    let budget = Duration::from_millis((length / (4 * 1024 * 1024)).clamp(250, 1000));
    let mut buf = [0; HEADER_BYTES];
    let bytes = header(file, 0, &mut buf)?;
    let mut head = bytes;
    if !take_box(&mut head, b"ftyp")?.starts_with(b"iso5") {
        return None;
    }
    let mut moov = take_box(&mut head, b"moov")?;
    take_box(&mut moov, b"mvhd")?;
    let mut tracks = vec![Track::parse(take_box(&mut moov, b"trak")?)?];
    if let Some(trak) = take_box(&mut moov, b"trak") {
        let second = Track::parse(trak)?;
        if tracks[0].id == second.id {
            return None;
        }
        tracks.push(second);
    }
    take_box(&mut moov, b"mvex")?;
    let start = bytes.len() - head.len();
    let prefix = bytes[..start].to_vec();
    let mut offset = start as u64;
    let mut end = length;
    let mut count = 0;
    while offset < end {
        // Limit both index memory and metadata seeks on a slow or disconnected recording drive.
        if started.elapsed() > budget {
            return None;
        }
        let mut data = header(file, offset, &mut buf)?;
        if end == length
            && data.get(4..8)? == b"mfra"
            && u64::from(word(data, 0)?) == length - offset
        {
            break;
        }
        let moof_size = word(data, 0)?;
        let mut moof = take_box(&mut data, b"moof")?;
        let mdat_size = word(data, 0)?;
        let size = moof_size.checked_add(mdat_size)?;
        if count == MAX_FRAGMENTS
            || data.get(4..8)? != b"mdat"
            || mdat_size <= 8
            || u64::from(size) > end - offset
            || (end != length && u64::from(size) != end - offset)
        {
            return None;
        }
        take_box(&mut moof, b"mfhd")?;
        let mut payload = moof_size + 8;
        for track in &mut tracks {
            payload = track.append(
                take_box(&mut moof, b"traf")?,
                payload,
                size,
                u64::from(size) == end - offset,
            )?;
        }
        if !moof.is_empty() || payload != size {
            return None;
        }
        offset += u64::from(size);
        count += 1;
        if count == 1 {
            (offset, end) = indexed_tail(file, &mut tracks, start as u64, offset, length)?;
            if !allow_scan && end == length {
                return None;
            }
            count = tracks[0].entries.len() / REFERENCE_BYTES;
        }
    }
    if count < 2 {
        return None;
    }
    Some(Fragments {
        prefix,
        tracks,
        end: offset,
    })
}

pub(crate) fn sequential_remux_seconds(file: &mut (impl Read + Seek), length: u64) -> Option<u64> {
    let tracks = read_fragments(file, length, false)?.tracks;
    if tracks.len() != 2 || tracks.iter().any(|track| !track.sequential) {
        return None;
    }
    tracks
        .iter()
        .map(|track| track.next.div_ceil(u64::from(track.scale)))
        .max()
}

pub(super) fn build(file: &mut (impl Read + Seek), length: u64) -> Option<FragmentIndex> {
    let Fragments {
        mut prefix,
        tracks,
        end,
    } = read_fragments(file, length, true)?;
    let start = prefix.len();
    prefix.reserve_exact(tracks.len() * (SIDX_HEADER + tracks[0].entries.len()));
    for (i, track) in tracks.iter().enumerate() {
        track.write(&mut prefix, tracks.len() - 1 - i);
    }
    // The old mfra uses physical offsets, so it must not follow the virtual segment index.
    let inserted = (prefix.len() - start) as u64;
    Some(FragmentIndex {
        prefix: prefix.into(),
        inserted,
        length: end.checked_add(inserted)?,
    })
}
