use super::avc::{
    each_nalu, parse_asc, parse_avcc, parse_video_seqhdr, seqhdr_video, tag_is_idr, AvcC, Colours,
    SpsInfo,
};
use super::flv::{
    read_cts, read_flv_header, read_tag, tag_is_audio_seqhdr, tag_is_video_coded_frame,
    tag_is_video_seqhdr, write_ops, write_preamble, write_tag, FlvTag, WriteOp,
};
use super::pump::{emit_copy_video, emit_resume_idr, should_reopen_input, silent_asc, Clock};
use super::slate::{
    build_silence, encode_slate, extract_slate_media, like_obs, slate_encoder_candidates,
    ENCODER_STALL_TIMEOUT, SLATE_FPS,
};
use std::{sync::atomic::AtomicBool, time::Duration};

#[test]
fn a_live_publisher_recovers_a_silent_reader_even_without_eof() {
    let short = Duration::from_millis(200);
    let ready = Duration::from_secs(2);
    let stalled = Duration::from_secs(16);
    assert!(should_reopen_input(true, false, stalled, ready));
    assert!(should_reopen_input(true, true, short, ready));
    assert!(!should_reopen_input(false, true, stalled, ready));
    assert!(!should_reopen_input(true, true, stalled, short));
    assert!(!should_reopen_input(true, false, short, ready));
}

const HEVC_SEQHDR: [u8; 132] = [
    0x90, 0x68, 0x76, 0x63, 0x31, 0x01, 0x01, 0x60, 0x00, 0x00, 0x00, 0x90, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x78, 0xF0, 0x00, 0xFC, 0xFD, 0xF8, 0xF8, 0x00, 0x00, 0x0F, 0x03, 0x20, 0x00, 0x01, 0x00,
    0x18, 0x40, 0x01, 0x0C, 0x01, 0xFF, 0xFF, 0x01, 0x60, 0x00, 0x00, 0x03, 0x00, 0x90, 0x00, 0x00,
    0x03, 0x00, 0x00, 0x03, 0x00, 0x78, 0x97, 0x02, 0x40, 0x21, 0x00, 0x01, 0x00, 0x3A, 0x42, 0x01,
    0x01, 0x01, 0x60, 0x00, 0x00, 0x03, 0x00, 0x90, 0x00, 0x00, 0x03, 0x00, 0x00, 0x03, 0x00, 0x78,
    0xA0, 0x03, 0xC0, 0x80, 0x11, 0x07, 0xCB, 0x96, 0x5D, 0x29, 0x08, 0x46, 0x45, 0xFD, 0x0C, 0x04,
    0x04, 0x00, 0x00, 0x03, 0x00, 0x04, 0x00, 0x00, 0x03, 0x00, 0x79, 0x80, 0x17, 0x79, 0x44, 0x00,
    0x02, 0xDC, 0x6C, 0x00, 0x00, 0xF4, 0x24, 0x04, 0x22, 0x00, 0x01, 0x00, 0x07, 0x44, 0x01, 0xC0,
    0xAD, 0xF0, 0x33, 0x24,
];

pub(super) const AV1_SEQHDR: [u8; 22] = [
    0x90, 0x61, 0x76, 0x30, 0x31, 0x81, 0x08, 0x0C, 0x00, 0x0A, 0x0B, 0x00, 0x00, 0x00, 0x42, 0xAB,
    0xBF, 0xC3, 0x70, 0x08, 0x66, 0x01,
];

pub(super) fn sample_avcc() -> Vec<u8> {
    let sps = [
        0x67, 0x42, 0xc0, 0x1f, 0xda, 0x01, 0x40, 0x16, 0xe8, 0x06, 0xd0, 0xa1, 0x35,
    ];
    let pps = [0x68, 0xce, 0x3c, 0x80];
    let mut v = vec![0x01, 0x42, 0xc0, 0x1f, 0xff, 0xe1];
    v.extend_from_slice(&(sps.len() as u16).to_be_bytes());
    v.extend_from_slice(&sps);
    v.push(0x01);
    v.extend_from_slice(&(pps.len() as u16).to_be_bytes());
    v.extend_from_slice(&pps);
    v
}

#[test]
fn only_explicit_video_only_headers_skip_audio_detection() {
    let mut buf = Vec::new();
    write_preamble(&mut buf).unwrap();
    for (version, flags, video_only) in [
        (1, 5, false),
        (1, 1, true),
        (1, 0, false),
        (1, 3, false),
        (2, 1, false),
    ] {
        buf[3] = version;
        buf[4] = flags;
        assert_eq!(
            read_flv_header(&mut &buf[..]).unwrap().video_only,
            video_only
        );
    }
    assert!(read_flv_header(&mut &buf[..12]).is_err());
}

#[test]
fn flv_ts_roundtrip_past_24bit() {
    let mut buf = Vec::new();
    let ts = 20_000_000u32;
    write_tag(&mut buf, 9, ts, &[0x17, 0x01, 0, 0, 0, 0xAA]).unwrap();
    let mut r = &buf[..];
    let tag = read_tag(&mut r).unwrap().unwrap();
    assert_eq!(tag.ts, ts);
    assert_eq!(tag.tag_type, 9);
    assert_eq!(tag.data.last(), Some(&0xAA));
}

#[test]
fn parse_avcc_caches_all_sets() {
    let a = parse_avcc(&sample_avcc()).expect("parseable avcC");
    assert_eq!(a.sps.len(), 1);
    assert_eq!(a.pps.len(), 1);
    assert_eq!(a.length_size, 4);
    assert_eq!(a.info.profile_idc, 66);
    assert_eq!(a.info.chroma_format_idc, 1);
    assert_eq!(a.info.frame_mbs_only, 1);
}

#[test]
fn the_colours_of_obs_are_read_from_its_headers() {
    for (encoder, header, full_range, codes) in [
        (
            "NVENC in full range",
            "1700000000014d402affe1002b674d402a965280f0044fcb80b7010101400000fa00007530380000030112a8800005b8d82ef288f8e14cb001000468eb8f20",
            Some(true),
            Some([1, 1, 1]),
        ),
        (
            "x264 in BT.601",
            "17000000000164002affe1001e6764002aacd940780227e5c05a83030320000003002000000f01e30632c001000468efbcb0fdf8f800",
            Some(false),
            Some([6, 6, 6]),
        ),
        (
            "x264 that says nothing",
            "17000000000164002affe1001b6764002aacd940780227e5c044000003000400000301e03c60c65801000468efbcb0fdf8f800",
            None,
            None,
        ),
        (
            "NVENC HEVC in BT.601",
            "90687663310101600000009000000000007bf000fcfdf8f800000f03200001001840010c01ffff01600000030090000003000003007b99c090210001003f42010101600000030090000003000003007ba003c0801107cb96674a421191bf50c05a8303030200000300020000030078c00bbca20000f424000005b8d80822000100074401c0a57c0cc9",
            Some(false),
            Some([6, 6, 6]),
        ),
        (
            "x265 in full range",
            "90687663310101600000009000000000007bf000fcfdf8f800000f03200001001840010c01ffff01600000030090000003000003007b999809210001002d42010101600000030090000003000003007ba003c08010e596666924e5780b7010101040000003004000000f0222000100074401c172b46240",
            Some(true),
            Some([1, 1, 1]),
        ),
        (
            "x265 that names no colours",
            "90687663310101600000009000000000007bf000fcfdf8f800000f03200001001840010c01ffff01600000030090000003000003007b999809210001002a42010101600000030090000003000003007ba003c08010e596666924e5780b4040000003004000000f0222000100074401c172b46240",
            Some(false),
            None,
        ),
        (
            "HEVC with every optional part before the colours",
            "90687663310101600000009000000000007bf000fcfdf8f800000f03a00001001840010c01ffff01600000030090000003000003007b999809a10001004e42010101600000030090000003000003007ba003c0801107cb9657b912fa6dddb49daaaaab0826ed3bd5ef6dd2a5f7556d749be9374dd52aabddf95ad7f4dd0bd88481ffe000800076e122012010a2000100074401c172b46240",
            Some(true),
            Some([9, 16, 9]),
        ),
        (
            "NVENC AV1 in full range",
            "906176303181090c000a0e0000004aabbfc370086640404061",
            Some(true),
            Some([1, 1, 1]),
        ),
        (
            "NVENC AV1 in BT.601",
            "906176303181090c000a0e0000004aabbfc370086641818181",
            Some(false),
            Some([6, 6, 6]),
        ),
    ] {
        let header: Vec<u8> = (0..header.len())
            .step_by(2)
            .map(|at| u8::from_str_radix(&header[at..at + 2], 16).unwrap())
            .collect();
        let info = parse_video_seqhdr(&header).expect(encoder).info;
        assert_eq!(info.colours, Colours { full_range, codes }, "{encoder}");
        assert_eq!((info.width, info.height), (1920, 1080), "{encoder}");
    }
}

#[test]
fn seqhdr_roundtrips_through_parse() {
    let a = parse_avcc(&sample_avcc()).unwrap();
    let hdr = seqhdr_video(&a);
    assert_eq!(&hdr[0..2], &[0x17, 0x00]);
    let a2 = parse_avcc(&hdr[5..]).expect("reparse sequence header");
    assert!(a2.info.semantically_eq(&a.info));
    assert_eq!(a2.sps, a.sps);
    assert_eq!(a2.pps, a.pps);
}

#[test]
fn asc_parse_48k_stereo() {
    let a = parse_asc(&[0xAF, 0x00, 0x11, 0x90, 0x56, 0xE5, 0x00]).unwrap();
    assert_eq!(a.sample_rate, 48000);
    assert_eq!(a.channels, 2);
    assert_eq!(a.object_type, 2);
}

#[test]
fn semantic_eq_ignores_vui_bytes() {
    let a = SpsInfo {
        width: 1920,
        height: 1080,
        profile_idc: 100,
        level_idc: 42,
        chroma_format_idc: 1,
        frame_mbs_only: 1,
        bit_depth_luma_minus8: 0,
        bit_depth_chroma_minus8: 0,
        log2_max_frame_num: 4,
        pic_order_cnt_type: 0,
        log2_max_pic_order_cnt_lsb: 4,
        colours: Colours::default(),
    };
    let mut b = a.clone();
    b.colours.full_range = Some(true);
    assert!(a.semantically_eq(&b));
    b.height = 720;
    assert!(!a.semantically_eq(&b));
    let mut c = a.clone();
    c.log2_max_frame_num += 1;
    assert!(!a.semantically_eq(&c));
    let mut d = a.clone();
    d.pic_order_cnt_type = 2;
    assert!(!a.semantically_eq(&d));
}

#[test]
fn idr_detection_bounds_checked() {
    let mut data = vec![0x17, 0x01, 0, 0, 0];
    let nal = [0x65u8, 0x88, 0x84];
    data.extend_from_slice(&(nal.len() as u32).to_be_bytes());
    data.extend_from_slice(&nal);
    assert!(tag_is_idr(&data, 4));
    let bad = vec![0x17, 0x01, 0, 0, 0, 0xFF, 0xFF, 0xFF, 0xFF, 0x65];
    assert!(!tag_is_idr(&bad, 4));
}

#[test]
fn audio_ts_is_drift_free() {
    let mut c = Clock::new(48000, 30);
    for _ in 0..48 {
        c.a_idx += 1;
    }
    assert_eq!(c.audio_ts(), 1024);
}

#[test]
fn standby_preserves_aac_timestamps_across_the_video_hold_threshold() {
    for sr in [7_350, 8_000, 32_000, 44_100, 48_000, 96_000] {
        for delay in [599, 600, 601, 1_500, 5_000] {
            let mut clock = Clock::new(sr, 30);
            clock.a_idx = 117;
            let first = clock.a_idx;
            clock.out_dts = clock.audio_ts() + delay;
            let mut ops = Vec::new();
            clock.fill_audio(&mut ops, || build_silence(2));
            for (i, op) in ops.iter().enumerate() {
                let expected = (first + i as u64) * 1_024_000 / u64::from(sr);
                assert_eq!(op.ts, expected as u32, "{sr} Hz, {delay} ms lag");
            }
            assert!(ops.last().unwrap().ts < clock.out_dts);
            assert!(clock.audio_ts() >= clock.out_dts);
        }
    }
}

#[test]
fn silence_follows_video_without_backfilling_a_long_gap() {
    for sr in [44_100, 48_000, 96_000] {
        let mut clock = Clock::new(sr, 30);
        let mut ops = Vec::new();
        for i in 1..=300 {
            clock.out_dts = i * 1000 / 30;
            clock.fill_audio(&mut ops, || build_silence(2));
        }
        assert_eq!(ops.len(), (10 * sr).div_ceil(1024) as usize);
        assert!(ops.windows(2).all(|w| w[0].ts < w[1].ts));

        ops.clear();
        clock.out_dts = 3_600_033;
        clock.fill_audio(&mut ops, || build_silence(2));
        assert!((1..=4).contains(&ops.len()));
        assert!(ops[0].ts >= 3_600_000);
        assert!(clock.audio_ts() >= clock.out_dts);
        clock.fill_audio(&mut ops, || panic!("audio already covers this frame"));
    }
}

#[test]
fn each_nalu_rejects_oversized_prefix() {
    let payload = [0x00, 0x00, 0x00, 0xFF, 0x65];
    assert!(each_nalu(&payload, 4).next().is_none());
}

#[test]
fn enhanced_rtmp_hevc_and_av1_headers_and_keyframes_parse() {
    use crate::platforms::VideoCodec;

    let hevc_seq = HEVC_SEQHDR;
    assert!(tag_is_video_seqhdr(&hevc_seq));
    assert!(!tag_is_video_coded_frame(&hevc_seq));
    let hevc = parse_video_seqhdr(&hevc_seq).expect("parse hvc1 sequence header");
    assert_eq!(hevc.codec(), VideoCodec::Hevc);
    assert_eq!(hevc.info.width, 1920);
    assert_eq!(hevc.info.height, 1080);
    assert_eq!(hevc.info.profile_idc, 1);
    assert_eq!(hevc.info.chroma_format_idc, 1);
    assert_eq!(hevc.info.bit_depth_luma_minus8, 0);
    assert_eq!(seqhdr_video(&hevc), hevc_seq);

    // PacketTypeCodedFramesX (0x93) with IDR_W_RADL (NAL type 19 => (19 << 1) = 0x26).
    let mut hevc_idr_x = vec![0x93, b'h', b'v', b'c', b'1'];
    let irap_nal = [0x26u8, 0x01, 0xAF, 0x12];
    hevc_idr_x.extend_from_slice(&(irap_nal.len() as u32).to_be_bytes());
    hevc_idr_x.extend_from_slice(&irap_nal);
    assert!(tag_is_video_coded_frame(&hevc_idr_x));
    assert!(tag_is_idr(&hevc_idr_x, 4));
    assert_eq!(read_cts(&hevc_idr_x), 0);
    let decorated_hevc = hevc.decorate_keyframe(&hevc_idr_x);
    assert!(decorated_hevc.len() > hevc_idr_x.len());
    assert!(tag_is_idr(&decorated_hevc, 4));

    // PacketTypeCodedFrames (0x91) with 24-bit CTS = 67 ms and non-IRAP trail NAL (type 1 => 0x02).
    let mut hevc_bframe = vec![0xA1, b'h', b'v', b'c', b'1', 0x00, 0x00, 0x43];
    let trail_nal = [0x02u8, 0x01, 0x55];
    hevc_bframe.extend_from_slice(&(trail_nal.len() as u32).to_be_bytes());
    hevc_bframe.extend_from_slice(&trail_nal);
    assert!(tag_is_video_coded_frame(&hevc_bframe));
    assert!(!tag_is_idr(&hevc_bframe, 4));
    assert_eq!(read_cts(&hevc_bframe), 67);

    // PacketTypeMetadata (0xD4) must not be treated as a coded frame or sequence header.
    let meta = [0xD4, b'h', b'v', b'c', b'1', 0x02, 0x00, 0x09];
    assert!(!tag_is_video_seqhdr(&meta));
    assert!(!tag_is_video_coded_frame(&meta));

    let av1_seq = AV1_SEQHDR;
    assert!(tag_is_video_seqhdr(&av1_seq));
    let av1 = parse_video_seqhdr(&av1_seq).expect("parse av01 sequence header");
    assert_eq!(av1.codec(), VideoCodec::Av1);
    assert_eq!(av1.info.width, 1920);
    assert_eq!(av1.info.height, 1080);
    assert_eq!(av1.info.profile_idc, 0);
    assert_eq!(av1.info.chroma_format_idc, 1);
    assert_eq!(av1.info.bit_depth_luma_minus8, 0);
    assert_eq!(seqhdr_video(&av1), av1_seq);
    assert!(!hevc.semantically_eq(&av1));

    let av1_key = [
        0x91, b'a', b'v', b'0', b'1', 0x12, 0x00, 0x32, 0x02, 0xAA, 0xBB,
    ];
    assert!(tag_is_video_coded_frame(&av1_key));
    assert!(tag_is_idr(&av1_key, 4));
    let decorated_av1 = av1.decorate_keyframe(&av1_key);
    assert!(
        decorated_av1.len() > av1_key.len(),
        "missing OBU_SEQUENCE_HEADER must be inserted after OBU_TEMPORAL_DELIMITER"
    );
    assert_eq!(&decorated_av1[5..7], &[0x12, 0x00]);
    assert_eq!(decorated_av1[7], 0x0A);
}

// Optional integration tests require ffmpeg and ffprobe on PATH: cargo test --locked --lib splicer -- --ignored.

use std::process::Command as PCommand;

pub(super) fn ff(args: &[&str]) -> bool {
    PCommand::new("ffmpeg")
        .args(args)
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false)
}

fn read_video_tags(flv: &[u8]) -> (AvcC, Vec<FlvTag>) {
    let mut r = flv;
    read_flv_header(&mut r).expect("FLV header");
    let mut avcc = None;
    let mut tags = Vec::new();
    while let Ok(Some(t)) = read_tag(&mut r) {
        if t.tag_type != 9 {
            continue;
        }
        if tag_is_video_seqhdr(&t.data) {
            avcc = parse_video_seqhdr(&t.data);
        } else if tag_is_video_coded_frame(&t.data) {
            tags.push(t);
        }
    }
    (avcc.expect("video sequence header in the OBS FLV"), tags)
}

#[test]
#[ignore]
fn e2e_splice_decodes_clean() {
    let dir = std::env::temp_dir().join("corneta-splice-e2e");
    let _ = std::fs::create_dir_all(&dir);
    let p = |n: &str| dir.join(n).to_string_lossy().to_string();
    let (obs, slate_png, slate_flv, out) =
        (p("obs.flv"), p("slate.png"), p("slate.flv"), p("out.flv"));

    assert!(
        ff(&[
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=1280x720:rate=30",
            "-t",
            "6",
            "-c:v",
            "libx264",
            "-profile:v",
            "high",
            "-preset",
            "veryfast",
            "-g",
            "60",
            "-keyint_min",
            "60",
            "-sc_threshold",
            "0",
            "-bf",
            "3",
            "-pix_fmt",
            "yuv420p",
            "-an",
            "-f",
            "flv",
            &obs
        ]),
        "generate obs.flv (is ffmpeg on PATH?)"
    );
    assert!(ff(&[
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=c=teal:size=1280x720",
        "-frames:v",
        "1",
        &slate_png
    ]));
    assert!(ff(&[
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-loop",
        "1",
        "-i",
        &slate_png,
        "-t",
        "2",
        "-r",
        "30",
        "-s",
        "1280x720",
        "-c:v",
        "libx264",
        "-profile:v",
        "high",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-x264-params",
        "keyint=60:min-keyint=60:scenecut=0",
        "-bf",
        "0",
        "-an",
        "-f",
        "flv",
        &slate_flv
    ]));

    let obs_flv = std::fs::read(&obs).unwrap();
    assert!(read_flv_header(&mut &obs_flv[..]).unwrap().video_only);
    let (avcc, obs_tags) = read_video_tags(&obs_flv);
    let (slate_frames, _) =
        extract_slate_media(&std::fs::read(&slate_flv).unwrap()).expect("slate frames");

    let idrs: Vec<usize> = obs_tags
        .iter()
        .enumerate()
        .filter(|(_, t)| tag_is_idr(&t.data, avcc.length_size))
        .map(|(i, _)| i)
        .collect();
    assert!(
        idrs.len() >= 2,
        "OBS fixture requires at least two keyframes"
    );
    let cut = idrs[1];

    let asc = silent_asc();
    let mut clock = Clock::new(asc.sample_rate, 30);
    let silence = || build_silence(asc.channels);
    let mut need_epoch = true;
    let mut v_epoch = 0i64;
    let mut ops: Vec<WriteOp> = Vec::new();

    for t in &obs_tags[..cut] {
        emit_copy_video(
            t.clone(),
            &avcc,
            &mut clock,
            &mut need_epoch,
            &mut v_epoch,
            &mut ops,
        );
        clock.fill_audio(&mut ops, silence);
    }
    let slate_base = clock.out_dts;
    for i in 0..60u32 {
        let f = &slate_frames[(i as usize) % slate_frames.len()];
        let dts =
            slate_base.wrapping_add((((i + 1) as f64) * 1000.0 / SLATE_FPS as f64).round() as u32);
        clock.out_dts = dts;
        ops.push(WriteOp {
            tag_type: 9,
            ts: dts,
            data: f.data.clone(),
        });
        clock.fill_audio(&mut ops, silence);
    }
    let resume = idrs.iter().copied().find(|&i| i > cut).unwrap_or(cut);
    need_epoch = true;
    emit_resume_idr(
        &obs_tags[resume],
        &avcc,
        &mut clock,
        &mut need_epoch,
        &mut v_epoch,
        silence,
        &mut ops,
    );
    for t in &obs_tags[resume + 1..] {
        emit_copy_video(
            t.clone(),
            &avcc,
            &mut clock,
            &mut need_epoch,
            &mut v_epoch,
            &mut ops,
        );
        clock.fill_audio(&mut ops, silence);
    }

    let mut buf = Vec::new();
    write_preamble(&mut buf).unwrap();
    write_tag(&mut buf, 9, 0, &seqhdr_video(&avcc)).unwrap();
    write_tag(&mut buf, 8, 0, &asc.bytes).unwrap();
    assert!(write_ops(&mut buf, &ops));
    std::fs::write(&out, &buf).unwrap();

    let mut prev: Option<u32> = None;
    {
        let mut r = &buf[..];
        read_flv_header(&mut r).unwrap();
        let mut seqhdrs = 0;
        while let Ok(Some(t)) = read_tag(&mut r) {
            if t.tag_type == 9 && tag_is_video_seqhdr(&t.data) {
                seqhdrs += 1;
                continue;
            }
            if t.tag_type == 9 {
                if let Some(pv) = prev {
                    assert!(t.ts > pv, "non-monotonic DTS: {} <= {}", t.ts, pv);
                }
                prev = Some(t.ts);
            }
        }
        assert_eq!(
            seqhdrs, 1,
            "there must be exactly one out-of-band sequence header"
        );
    }

    // framemd5 decodes each frame without null-muxer CFR retiming that can obscure timestamp errors.
    let decode = PCommand::new("ffmpeg")
        .args([
            "-hide_banner",
            "-v",
            "error",
            "-fflags",
            "+genpts",
            "-i",
            &out,
            "-f",
            "framemd5",
            "-",
        ])
        .output()
        .expect("run ffmpeg decoding");
    let stderr = String::from_utf8_lossy(&decode.stderr);
    assert!(
        decode.status.success() && stderr.trim().is_empty(),
        "spliced output produced an H.264 or AAC decoding error:\n{stderr}"
    );
    assert!(String::from_utf8_lossy(&decode.stdout).contains("#media_type 1: audio"));
}

pub(super) fn read_flv_all(flv: &[u8]) -> (AvcC, Vec<u8>, Vec<FlvTag>) {
    let mut r = flv;
    read_flv_header(&mut r).expect("FLV header");
    let (mut avcc, mut asc, mut tags) = (None, None, Vec::new());
    while let Ok(Some(t)) = read_tag(&mut r) {
        if t.tag_type == 9 && tag_is_video_seqhdr(&t.data) {
            avcc = parse_avcc(&t.data[5..]);
        } else if t.tag_type == 8 && tag_is_audio_seqhdr(&t.data) {
            asc = Some(t.data);
        } else if t.tag_type == 8 || (t.tag_type == 9 && tag_is_video_coded_frame(&t.data)) {
            tags.push(t);
        }
    }
    (avcc.expect("avcC"), asc.expect("ASC"), tags)
}

#[test]
#[ignore]
fn e2e_video_slate_decodes_clean() {
    let dir = std::env::temp_dir().join("corneta-splice-e2e-vid");
    let _ = std::fs::create_dir_all(&dir);
    let p = |n: &str| dir.join(n).to_string_lossy().to_string();
    let (obs, src, slate_flv, out) = (p("obs.flv"), p("src.mp4"), p("slate_vid.flv"), p("out.flv"));

    assert!(
        ff(&[
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=1280x720:rate=30",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:sample_rate=48000",
            "-t",
            "6",
            "-c:v",
            "libx264",
            "-profile:v",
            "high",
            "-preset",
            "veryfast",
            "-g",
            "60",
            "-keyint_min",
            "60",
            "-sc_threshold",
            "0",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-b:a",
            "160k",
            "-f",
            "flv",
            &obs
        ]),
        "generate obs.flv"
    );
    assert!(
        ff(&[
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=640x480:rate=25",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=880:sample_rate=44100",
            "-t",
            "4",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-ar",
            "44100",
            "-ac",
            "2",
            "-f",
            "mp4",
            &src
        ]),
        "generate src.mp4"
    );
    assert!(
        ff(&[
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            &src,
            "-t",
            "30",
            "-vf",
            "scale=1280:720,fps=30",
            "-c:v",
            "libx264",
            "-profile:v",
            "high",
            "-preset",
            "veryfast",
            "-pix_fmt",
            "yuv420p",
            "-x264-params",
            "keyint=60:min-keyint=60:scenecut=0",
            "-bf",
            "0",
            "-c:a",
            "aac",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-b:a",
            "160k",
            "-f",
            "flv",
            &slate_flv
        ]),
        "transcode video slate"
    );

    let (avcc, obs_asc, obs_tags) = read_flv_all(&std::fs::read(&obs).unwrap());
    let (slate_frames, slate_audio) =
        extract_slate_media(&std::fs::read(&slate_flv).unwrap()).expect("slate media");
    assert!(
        slate_frames.len() > 60,
        "video slate must contain multiple GOPs, got {} frames",
        slate_frames.len()
    );
    assert!(
        !slate_audio.is_empty(),
        "video slate with an audio track must yield audio frames"
    );
    assert!(
        slate_frames[0].keyframe,
        "the first slate frame must be an IDR"
    );

    let idrs: Vec<usize> = obs_tags
        .iter()
        .enumerate()
        .filter(|(_, t)| t.tag_type == 9 && tag_is_idr(&t.data, avcc.length_size))
        .map(|(i, _)| i)
        .collect();
    assert!(idrs.len() >= 2);
    let cut = idrs[1];

    let mut clock = Clock::new(48000, 30);
    let (mut need_epoch, mut v_epoch) = (true, 0i64);
    let mut ops: Vec<WriteOp> = Vec::new();
    let drop_audio_at = obs_tags[cut].ts - 750;
    for t in &obs_tags[..cut] {
        if t.tag_type == 9 {
            emit_copy_video(
                t.clone(),
                &avcc,
                &mut clock,
                &mut need_epoch,
                &mut v_epoch,
                &mut ops,
            );
        } else if t.ts < drop_audio_at {
            clock.push_audio(&mut ops, t.data.clone().into());
        }
    }
    let slate_base = clock.out_dts;
    assert!(clock.audio_ts() > 0 && clock.audio_ts() + 600 < slate_base);
    clock.fill_audio(&mut ops, || build_silence(2));
    let slate_start = ops.len();
    let (mut si, mut ai) = (0usize, 0usize);
    for i in 0..90u32 {
        let dts =
            slate_base.wrapping_add((((i + 1) as f64) * 1000.0 / SLATE_FPS as f64).round() as u32);
        clock.out_dts = dts;
        clock.started = true;
        ops.push(WriteOp {
            tag_type: 9,
            ts: dts,
            data: slate_frames[si % slate_frames.len()].data.clone(),
        });
        si += 1;
        clock.fill_audio(&mut ops, || {
            let audio = slate_audio[ai % slate_audio.len()].clone();
            ai += 1;
            audio
        });
    }
    let first_audio = ops[slate_start..]
        .iter()
        .find(|op| op.tag_type == 8)
        .unwrap();
    assert_eq!(first_audio.data, slate_audio[0]);
    assert!((slate_base..slate_base + 22).contains(&first_audio.ts));
    let resume = idrs.iter().copied().find(|&i| i > cut).unwrap_or(cut);
    need_epoch = true;
    emit_resume_idr(
        &obs_tags[resume],
        &avcc,
        &mut clock,
        &mut need_epoch,
        &mut v_epoch,
        || build_silence(2),
        &mut ops,
    );
    for t in &obs_tags[resume + 1..] {
        if t.tag_type == 9 {
            emit_copy_video(
                t.clone(),
                &avcc,
                &mut clock,
                &mut need_epoch,
                &mut v_epoch,
                &mut ops,
            );
        } else {
            clock.push_audio(&mut ops, t.data.clone().into());
        }
    }

    for (i, op) in ops.iter().filter(|op| op.tag_type == 8).enumerate() {
        assert_eq!(op.ts, (i as u64 * 1_024_000 / 48_000) as u32);
    }
    assert!(clock.audio_ts().abs_diff(clock.out_dts) < 200);
    let mut buf = Vec::new();
    write_preamble(&mut buf).unwrap();
    write_tag(&mut buf, 9, 0, &seqhdr_video(&avcc)).unwrap();
    write_tag(&mut buf, 8, 0, &obs_asc).unwrap();
    assert!(write_ops(&mut buf, &ops));
    std::fs::write(&out, &buf).unwrap();

    let decode = PCommand::new("ffmpeg")
        .args([
            "-hide_banner",
            "-v",
            "error",
            "-fflags",
            "+genpts",
            "-i",
            &out,
            "-f",
            "framemd5",
            "-",
        ])
        .output()
        .expect("run ffmpeg decoding");
    let stderr = String::from_utf8_lossy(&decode.stderr);
    assert!(
        decode.status.success() && stderr.trim().is_empty(),
        "video slate produced a decoding error:\n{stderr}"
    );

    let probe = PCommand::new("ffprobe")
        .args([
            "-v",
            "error",
            "-select_streams",
            "a",
            "-show_entries",
            "stream=codec_name",
            "-of",
            "csv=p=0",
            &out,
        ])
        .output()
        .expect("run ffprobe");
    assert!(
        String::from_utf8_lossy(&probe.stdout).contains("aac"),
        "output must contain an AAC track"
    );
}

#[test]
#[ignore]
fn e2e_enhanced_rtmp_hevc_and_av1_splice_decodes_clean() {
    let dir = std::env::temp_dir().join("corneta-splice-e2e-ertmp");
    let _ = std::fs::create_dir_all(&dir);
    let p = |n: &str| dir.join(n).to_string_lossy().to_string();

    for (label, encoder, extra) in [
        (
            "hevc",
            "libx265",
            &[
                "-preset",
                "ultrafast",
                "-x265-params",
                "bframes=0:keyint=30:min-keyint=30:scenecut=0:log-level=error",
            ][..],
        ),
        ("av1", "libsvtav1", &["-preset", "12"][..]),
    ] {
        let obs = p(&format!("obs_{label}.flv"));
        let slate_flv = p(&format!("slate_{label}.flv"));
        let out = p(&format!("out_{label}.flv"));

        let mut obs_args = vec![
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=size=1280x720:rate=30",
            "-t",
            "4",
            "-c:v",
            encoder,
            "-g",
            "30",
            "-pix_fmt",
            "yuv420p",
        ];
        obs_args.extend_from_slice(extra);
        obs_args.extend(["-an", "-f", "flv", &obs]);
        assert!(ff(&obs_args), "generate {obs}");

        let mut slate_args = vec![
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "lavfi",
            "-i",
            "color=c=navy:size=1280x720:rate=30",
            "-t",
            "2",
            "-c:v",
            encoder,
            "-g",
            "30",
            "-pix_fmt",
            "yuv420p",
        ];
        slate_args.extend_from_slice(extra);
        slate_args.extend(["-an", "-f", "flv", &slate_flv]);
        assert!(ff(&slate_args), "generate {slate_flv}");

        let obs_flv = std::fs::read(&obs).unwrap();
        let (avcc, obs_tags) = read_video_tags(&obs_flv);
        let (slate_frames, _) =
            extract_slate_media(&std::fs::read(&slate_flv).unwrap()).expect("slate frames");
        assert!(
            slate_frames[0].keyframe,
            "{label} first slate frame keyframe"
        );

        let idrs: Vec<usize> = obs_tags
            .iter()
            .enumerate()
            .filter(|(_, t)| tag_is_idr(&t.data, avcc.length_size))
            .map(|(i, _)| i)
            .collect();
        assert!(
            idrs.len() >= 2,
            "{label} OBS fixture needs at least 2 keyframes"
        );
        let cut = idrs[1];

        let mut clock = Clock::new(48000, 30);
        let mut need_epoch = true;
        let mut v_epoch = 0i64;
        let mut ops: Vec<WriteOp> = Vec::new();
        for t in &obs_tags[..cut] {
            emit_copy_video(
                t.clone(),
                &avcc,
                &mut clock,
                &mut need_epoch,
                &mut v_epoch,
                &mut ops,
            );
        }
        let slate_base = clock.out_dts;
        for i in 0..30u32 {
            let f = &slate_frames[(i as usize) % slate_frames.len()];
            let dts = slate_base
                .wrapping_add((((i + 1) as f64) * 1000.0 / SLATE_FPS as f64).round() as u32);
            clock.out_dts = dts;
            ops.push(WriteOp {
                tag_type: 9,
                ts: dts,
                data: f.data.clone(),
            });
        }
        let resume = idrs.iter().copied().find(|&i| i > cut).unwrap_or(cut);
        need_epoch = true;
        emit_resume_idr(
            &obs_tags[resume],
            &avcc,
            &mut clock,
            &mut need_epoch,
            &mut v_epoch,
            || build_silence(2),
            &mut ops,
        );
        for t in &obs_tags[resume + 1..] {
            emit_copy_video(
                t.clone(),
                &avcc,
                &mut clock,
                &mut need_epoch,
                &mut v_epoch,
                &mut ops,
            );
        }

        let mut buf = Vec::new();
        write_preamble(&mut buf).unwrap();
        write_tag(&mut buf, 9, 0, &seqhdr_video(&avcc)).unwrap();
        write_tag(&mut buf, 8, 0, &silent_asc().bytes).unwrap();
        assert!(write_ops(&mut buf, &ops));
        std::fs::write(&out, &buf).unwrap();

        let decode = PCommand::new("ffmpeg")
            .args([
                "-hide_banner",
                "-v",
                "error",
                "-fflags",
                "+genpts",
                "-i",
                &out,
                "-f",
                "framemd5",
                "-",
            ])
            .output()
            .expect("decode spliced enhanced rtmp");
        let stderr = String::from_utf8_lossy(&decode.stderr);
        assert!(
            stderr.trim().is_empty(),
            "spliced {label} output produced a decoding error:\n{stderr}"
        );
    }
    let _ = std::fs::remove_dir_all(&dir);
}

#[test]
fn extracts_av1_sequence_header_from_inband_keyframe_obu() {
    use super::enhanced_flv::{is_mediamtx_synthetic_av1, parse_av1_keyframe_seqhdr};
    let mtx_placeholder = [
        0x90, b'a', b'v', b'0', b'1', 0x81, 0x08, 0x0C, 0x00, 0x0A, 0x0B, 0x00, 0x00, 0x00, 0x42,
        0xAB, 0xBF, 0xC3, 0x70, 0x0B, 0xE0, 0x01,
    ];
    let mtx_avcc = parse_video_seqhdr(&mtx_placeholder).expect("parse synthetic av1C");
    assert!(is_mediamtx_synthetic_av1(&mtx_avcc));
    assert_eq!((mtx_avcc.info.width, mtx_avcc.info.height), (1920, 1080));

    let kf_720p = [
        0x91, b'a', b'v', b'0', b'1', 0x12, 0x00, 0x0A, 0x0B, 0x00, 0x00, 0x00, 0x2D, 0x4C, 0xFF,
        0xB3, 0xC0, 0x21, 0x98, 0x04, 0x32, 0x02, 0xAA, 0xBB,
    ];
    let real_avcc = parse_av1_keyframe_seqhdr(&kf_720p).expect("extract 720p av1C from keyframe");
    assert!(!is_mediamtx_synthetic_av1(&real_avcc));
    assert_eq!((real_avcc.info.width, real_avcc.info.height), (1280, 720));
    assert_eq!(real_avcc.info.profile_idc, 0);
    assert_eq!(real_avcc.info.chroma_format_idc, 1);
    assert_eq!(real_avcc.info.bit_depth_luma_minus8, 0);
}

fn slate_configs() -> [AvcC; 3] {
    [
        parse_avcc(&sample_avcc()).expect("parseable avcC"),
        parse_video_seqhdr(&HEVC_SEQHDR).expect("parse hvc1 sequence header"),
        parse_video_seqhdr(&AV1_SEQHDR).expect("parse av01 sequence header"),
    ]
}

#[test]
fn every_slate_encoder_is_capped_at_the_program_bitrate() {
    for obs in slate_configs() {
        let candidates =
            slate_encoder_candidates(&obs, Some("h264_nvenc"), "60", 6000).expect("candidates");
        assert!(!candidates.is_empty());
        for args in candidates {
            let s = args.join(" ");
            let software_av1 = s.contains("libsvtav1");
            let peak = if software_av1 { 5100 } else { 6000 };
            assert!(
                s.contains(&format!("-maxrate {peak}k -bufsize {peak}k")),
                "{:?} slate must not exceed the copy limit: {s}",
                obs.codec()
            );
            let software = s.contains("libx264") || software_av1;
            if software_av1 {
                assert!(s.contains("-svtav1-params mbr-overshoot-pct=0"));
            }
            assert_eq!(
                s.contains("-crf"),
                software,
                "software encoders keep CRF quality under the cap: {s}"
            );
            if !software {
                assert!(
                    s.contains("-b:v 3000k"),
                    "hardware encoders aim below the peak so a still slate is not padded: {s}"
                );
            }
        }
    }
}

/// Peak bitrate over any one-second window of SLATE_FPS frames.
fn peak_kbps(frames: &[super::slate::SlateFrame]) -> u64 {
    let window = SLATE_FPS as usize;
    frames
        .windows(window.min(frames.len()))
        .map(|w| w.iter().map(|f| f.data.len() as u64).sum::<u64>() * 8 / 1000)
        .max()
        .unwrap_or(0)
}

/// The slate loops, so its average over one loop is what a destination receives sustained.
fn average_kbps(frames: &[super::slate::SlateFrame]) -> u64 {
    let bits = frames.iter().map(|f| f.data.len() as u64).sum::<u64>() * 8;
    bits * u64::from(SLATE_FPS) / frames.len().max(1) as u64 / 1000
}

#[test]
#[ignore]
fn e2e_slate_encoders_stay_under_the_bitrate_cap_on_high_motion_video() {
    let dir = tempfile::tempdir().expect("temporary slate directory");
    let src = dir.path().join("noise.mp4");
    let running = AtomicBool::new(true);
    assert!(
        encode_slate(
            PCommand::new("ffmpeg").args([
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-f",
                "lavfi",
                "-i",
                "testsrc2=size=1920x1080:rate=30,noise=alls=60:allf=t+u",
                "-t",
                "10",
                "-c:v",
                "libx264",
                "-crf",
                "10",
                "-preset",
                "ultrafast",
                "-pix_fmt",
                "yuv420p",
            ]),
            &src,
            &running,
            ENCODER_STALL_TIMEOUT,
            crate::job::adopt,
        )
        .expect("generate high-motion source")
        .success(),
        "generate a high-motion source (is ffmpeg on PATH?)"
    );
    const CAP: u64 = 3000;
    let mut software_checked = 0;
    for obs in slate_configs() {
        let gop = (SLATE_FPS * 2).to_string();
        for enc_args in slate_encoder_candidates(&obs, None, &gop, CAP as u32).unwrap() {
            let software = enc_args.iter().any(|a| a == "libx264" || a == "libsvtav1");
            let out = dir.path().join("slate.flv");
            let result = encode_slate(
                PCommand::new("ffmpeg")
                    .args(["-y", "-hide_banner", "-loglevel", "error", "-i"])
                    .arg(&src)
                    .args(["-vf", &format!("scale=1920:1080,fps={SLATE_FPS}")])
                    .args(&enc_args)
                    .args(["-an", "-f", "flv"]),
                &out,
                &running,
                ENCODER_STALL_TIMEOUT,
                crate::job::adopt,
            );
            if !result.as_ref().is_ok_and(|status| status.success()) {
                assert!(
                    !software,
                    "software slate encoder must run: {enc_args:?}, {result:?}"
                );
                eprintln!(
                    "Hardware slate encoder {} unavailable: {result:?}",
                    enc_args[1]
                );
                continue;
            }
            let flv = std::fs::read(&out).expect("read slate");
            let (frames, _) = extract_slate_media(&flv).expect("slate frames");
            assert_eq!(frames.len(), 10 * SLATE_FPS as usize);
            let peak = peak_kbps(&frames);
            let average = average_kbps(&frames);
            eprintln!(
                "{} encoded {} frames at {average} kbps average and {peak} kbps peak",
                enc_args[1],
                frames.len()
            );
            let average_limit = if enc_args[1] == "libsvtav1" {
                CAP
            } else {
                CAP * 105 / 100
            };
            assert!(
                average <= average_limit,
                "{enc_args:?} averaged {average} kbps over the loop, above the {CAP} kbps cap"
            );
            // A one-second VBV lets any second carry at most maxrate plus a full buffer.
            // SVT-AV1 enforces its cap over longer spans, so only its average is bounded.
            if enc_args[1] != "libsvtav1" {
                assert!(
                    peak <= CAP * 2,
                    "{enc_args:?} peaked at {peak} kbps, beyond the VBV bound"
                );
            }
            software_checked += usize::from(software);
        }
    }
    assert_eq!(software_checked, 2, "libx264 and libsvtav1 both ran");
}

#[test]
fn slate_rejects_partial_tags_after_a_valid_keyframe() {
    let mut data = b"FLV\x01\x01\x00\x00\x00\x09\x00\x00\x00\x00".to_vec();
    let header = seqhdr_video(&parse_avcc(&sample_avcc()).unwrap());
    write_tag(&mut data, 9, 0, &header).unwrap();
    write_tag(&mut data, 9, 0, &[0x17, 1, 0, 0, 0, 0, 0, 0, 2, 0x65, 1]).unwrap();
    assert!(extract_slate_media(&data).is_some());
    let start = data.len();
    write_tag(&mut data, 8, 20, &[0xaf, 1, 2, 3]).unwrap();
    for end in start + 1..data.len() {
        assert!(
            extract_slate_media(&data[..end]).is_none(),
            "unexpected partial frame at {end}"
        );
    }
}

#[test]
#[ignore = "requires verified FFmpeg in the disposable Contributor checkout"]
fn small_slate_packets_keep_the_encoder_watchdog_alive() {
    let dir = tempfile::tempdir().expect("temporary slate directory");
    let output = dir.path().join("paced.flv");
    let result = encode_slate(
        PCommand::new("ffmpeg").args([
            "-re",
            "-f",
            "lavfi",
            "-i",
            "color=size=16x16:rate=10",
            "-t",
            "6",
            "-c:v",
            "flv",
            "-f",
            "flv",
        ]),
        &output,
        &AtomicBool::new(true),
        Duration::from_secs(3),
        crate::job::adopt,
    )
    .expect("small packets must count as progress before the muxer buffer fills");
    assert!(result.success());
}

#[test]
#[ignore = "requires verified FFmpeg in the disposable Contributor checkout"]
fn the_pause_screen_is_encoded_in_the_colours_of_obs() {
    let dir = tempfile::tempdir().expect("temporary slate directory");
    let output = dir.path().join("pause.flv");
    let mut obs = parse_avcc(&sample_avcc()).expect("parseable avcC");
    for (full_range, codes, luma_of_red) in [
        (Some(false), Some([1, 1, 1]), 63),
        (Some(true), Some([1, 1, 1]), 54),
        (Some(false), Some([6, 6, 6]), 81),
        (Some(false), Some([1, 13, 1]), 63),
        (None, None, 63),
    ] {
        // The second one is not as wide as OBS, so it goes over a dark blur of itself.
        for (size, shape) in [("1280x720", None), ("720x720", Some(1.0))] {
            obs.info.colours = Colours { full_range, codes };
            let encoder = slate_encoder_candidates(&obs, None, "60", 3000).unwrap();
            let red = format!("color=red:size={size}:rate=30,scale=out_color_matrix=bt709,format=yuv420p,setparams=colorspace=unknown");
            let filter = like_obs(&obs.info, shape, "bt709");
            let result = encode_slate(
                PCommand::new("ffmpeg")
                    .args([
                        "-y",
                        "-f",
                        "lavfi",
                        "-i",
                        &red,
                        "-frames:v",
                        "1",
                        "-vf",
                        &filter,
                    ])
                    .args(&encoder[0])
                    .args(["-f", "flv"]),
                &output,
                &AtomicBool::new(true),
                ENCODER_STALL_TIMEOUT,
                crate::job::adopt,
            );
            assert!(result.expect("pause screen").success());
            let flv = std::fs::read(&output).unwrap();
            let mut tags = &flv[..];
            read_flv_header(&mut tags).unwrap();
            let header = std::iter::from_fn(|| read_tag(&mut tags).ok().flatten())
                .find(|tag| tag_is_video_seqhdr(&tag.data))
                .and_then(|tag| parse_video_seqhdr(&tag.data))
                .expect("H.264 header");
            assert_eq!(header.info.colours, obs.info.colours);
            let picture = PCommand::new("ffmpeg")
                .args(["-loglevel", "error", "-i"])
                .arg(&output)
                .args(["-f", "rawvideo", "-"])
                .output()
                .unwrap();
            let (width, height) = (obs.info.width as usize, obs.info.height as usize);
            let luma = |x| i32::from(picture.stdout[height / 2 * width + x]);
            let (middle, side) = (luma(width / 2), luma(0));
            assert!((middle - luma_of_red).abs() <= 2, "{middle} for {filter}");
            let expected = if shape.is_some() {
                luma_of_red * 2 / 5 + 10
            } else {
                luma_of_red
            };
            assert!((side - expected).abs() <= 3, "{side} for {filter}");
        }
    }
}

#[test]
#[ignore = "requires verified FFmpeg in the disposable Contributor checkout"]
fn stalled_slate_encode_returns_control_to_setup() {
    let unused_output =
        std::env::temp_dir().join(format!("corneta-no-slate-{}", std::process::id()));
    let result = encode_slate(
        PCommand::new("ffmpeg").args([
            "-nostdin",
            "-re",
            "-f",
            "lavfi",
            "-i",
            "color=size=16x16:rate=1",
            "-f",
            "null",
        ]),
        &unused_output,
        &AtomicBool::new(true),
        Duration::from_millis(400),
        crate::job::adopt,
    );
    assert_eq!(result.unwrap_err().kind(), std::io::ErrorKind::TimedOut);
}
