use std::io::{Seek, SeekFrom, Write};
use std::sync::atomic::Ordering;

use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::net::TcpStream;

use super::*;

const LARGE_FILE_BYTES: u64 = 12 * 1024 * 1024 * 1024;

struct Fixture(PathBuf);

impl Fixture {
    fn new(size: u64) -> Self {
        let root =
            std::env::temp_dir().join(format!("corneta-replay-test-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir(&root).expect("Create isolated replay fixture directory");
        let path = root.join("synthetic.mp4");
        let mut file = std::fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(&path)
            .expect("Create synthetic recording");
        if size > 1024 * 1024 {
            mark_sparse(&file);
        }
        file.set_len(size).expect("Set synthetic recording size");
        if size >= 8 {
            file.write_all(b"headTEST").unwrap();
            file.seek(SeekFrom::End(-8)).unwrap();
            file.write_all(b"tailTEST").unwrap();
        }
        Self(path)
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
        let _ = std::fs::remove_dir(self.0.parent().unwrap());
    }
}

#[cfg(windows)]
fn mark_sparse(file: &File) {
    use std::os::windows::io::AsRawHandle;
    use windows::Win32::Foundation::HANDLE;
    use windows::Win32::System::Ioctl::FSCTL_SET_SPARSE;
    use windows::Win32::System::IO::DeviceIoControl;

    let mut returned = 0;
    // SAFETY: the live file owns this handle; the synchronous call uses a valid output counter.
    unsafe {
        DeviceIoControl(
            HANDLE(file.as_raw_handle()),
            FSCTL_SET_SPARSE,
            None,
            0,
            None,
            0,
            Some(&mut returned),
            None,
        )
    }
    .expect("Synthetic large-file tests require sparse-file support");
}

#[cfg(unix)]
fn mark_sparse(_file: &File) {}

struct Reply {
    status: u16,
    headers: HashMap<String, String>,
    body: BufReader<TcpStream>,
}

async fn request(server: &Server, path: &str, method: &str, extra: &str) -> Reply {
    let mut socket = TcpStream::connect(&server.authority).await.unwrap();
    socket
        .write_all(
            format!(
                "{method} {path} HTTP/1.1\r\nHost: {}\r\n{extra}Connection: close\r\n\r\n",
                server.authority
            )
            .as_bytes(),
        )
        .await
        .unwrap();
    receive(BufReader::new(socket)).await
}

async fn receive(mut body: BufReader<TcpStream>) -> Reply {
    let mut line = String::new();
    body.read_line(&mut line).await.unwrap();
    let status = line.split_whitespace().nth(1).unwrap().parse().unwrap();
    let mut headers = HashMap::new();
    loop {
        line.clear();
        body.read_line(&mut line).await.unwrap();
        if line == "\r\n" {
            break;
        }
        let (name, value) = line.trim_end().split_once(':').unwrap();
        headers.insert(name.to_ascii_lowercase(), value.trim().to_owned());
    }
    Reply {
        status,
        headers,
        body,
    }
}

fn route(server: &Server, url: &str) -> String {
    format!("/replay/{}", server.token(url).unwrap())
}

fn grant_for(server: &Server, url: &str) -> Arc<Grant> {
    server.find(server.token(url).unwrap()).unwrap()
}

async fn drained(grant: &Grant) {
    tokio::time::timeout(Duration::from_secs(5), async {
        while grant.active_requests.load(Ordering::Relaxed) != 0 {
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
    })
    .await
    .expect("Disconnected replay requests release their read permits");
}

#[test]
fn byte_ranges_preserve_large_offsets_and_http_bounds() {
    let cases = [
        ("bytes=0-7", Some((0, 8, true))),
        ("bytes=4294967296-4294967303", Some((4294967296, 8, true))),
        ("bytes=-8", Some((LARGE_FILE_BYTES - 8, 8, true))),
        ("bytes=12884901880-", Some((LARGE_FILE_BYTES - 8, 8, true))),
        (
            "bytes=12884901880-99999999999",
            Some((LARGE_FILE_BYTES - 8, 8, true)),
        ),
        ("bytes=-99999999999", Some((0, LARGE_FILE_BYTES, true))),
        ("bytes=0-0,8-9", Some((0, LARGE_FILE_BYTES, false))),
        ("items=0-7", Some((0, LARGE_FILE_BYTES, false))),
        ("bytes=12884901888-", None),
        ("bytes=9-8", None),
        ("bytes=-0", None),
        ("bytes=+1-2", None),
        ("bytes=18446744073709551616-", None),
        ("bytes=nope", None),
    ];
    for (input, expected) in cases {
        let mut headers = HeaderMap::new();
        headers.insert(header::RANGE, HeaderValue::from_str(input).unwrap());
        let actual = range::parse(&headers, LARGE_FILE_BYTES)
            .ok()
            .map(|range| (range.start, range.len, range.partial));
        assert_eq!(
            actual, expected,
            "Unexpected byte range interpretation: {input}"
        );
    }
}

#[tokio::test]
async fn large_head_and_tail_ranges_read_only_requested_bytes() {
    let fixture = Fixture::new(LARGE_FILE_BYTES);
    let server = Server::start().await.unwrap();
    let url = server.grant(fixture.0.clone()).await.unwrap();
    let path = route(&server, &url);
    let grant = grant_for(&server, &url);

    let mut head = request(&server, &path, "HEAD", "Range: bytes=0-7\r\n").await;
    assert_eq!(
        head.status, 200,
        "HEAD ignores Range and never reads file bytes"
    );
    assert_eq!(head.headers["content-length"], LARGE_FILE_BYTES.to_string());
    let mut body = Vec::new();
    head.body.read_to_end(&mut body).await.unwrap();
    assert!(body.is_empty());
    assert_eq!(grant.stats().bytes_read, 0);

    for (range, expected, start) in [
        ("bytes=0-7", b"headTEST", 0),
        ("bytes=-8", b"tailTEST", LARGE_FILE_BYTES - 8),
    ] {
        let mut response = request(&server, &path, "GET", &format!("Range: {range}\r\n")).await;
        assert_eq!(response.status, 206);
        assert_eq!(response.headers["content-length"], "8");
        assert_eq!(
            response.headers["content-range"],
            format!("bytes {start}-{}/{LARGE_FILE_BYTES}", start + 7)
        );
        let mut body = Vec::new();
        response.body.read_to_end(&mut body).await.unwrap();
        assert_eq!(body, expected);
    }
    drained(&grant).await;
    assert_eq!(grant.stats().bytes_read, 16);
    assert_eq!(grant.stats().file_bytes, LARGE_FILE_BYTES);
    assert_eq!(grant.stats().peak_buffered_bytes, 8);
    server.release(&url);
}

#[tokio::test]
async fn no_range_starts_a_12_gib_response_without_reading_the_whole_file() {
    let fixture = Fixture::new(LARGE_FILE_BYTES);
    let server = Server::start().await.unwrap();
    let url = server.grant(fixture.0.clone()).await.unwrap();
    let grant = grant_for(&server, &url);
    let mut response = tokio::time::timeout(
        Duration::from_secs(5),
        request(&server, &route(&server, &url), "GET", ""),
    )
    .await
    .expect("A large replay starts responding without a whole-file scan");
    assert_eq!(response.status, 200);
    assert_eq!(
        response.headers["content-length"],
        LARGE_FILE_BYTES.to_string()
    );
    assert!(!response.headers.contains_key("content-range"));
    let mut first = [0; 8];
    response.body.read_exact(&mut first).await.unwrap();
    assert_eq!(&first, b"headTEST");
    drop(response);
    drained(&grant).await;
    let stats = grant.stats();
    assert!(
        stats.bytes_read < 32 * 1024 * 1024,
        "Disconnect must stop disk reads after bounded socket read-ahead, read {} bytes",
        stats.bytes_read
    );
    assert_eq!(stats.peak_buffered_bytes, stream::READ_BUFFER_BYTES as u64);
    assert_eq!(stats.range_requests, 0);
    let stopped_at = stats.bytes_read;
    tokio::time::sleep(Duration::from_millis(50)).await;
    assert_eq!(grant.stats().bytes_read, stopped_at);
    server.release(&url);
}

#[tokio::test]
async fn malformed_or_unsatisfiable_ranges_do_not_read_media() {
    let fixture = Fixture::new(16);
    let server = Server::start().await.unwrap();
    let url = server.grant(fixture.0.clone()).await.unwrap();
    let grant = grant_for(&server, &url);
    for range in ["bytes=16-", "bytes=-0", "bytes=invalid"] {
        let response = request(
            &server,
            &route(&server, &url),
            "GET",
            &format!("Range: {range}\r\n"),
        )
        .await;
        assert_eq!(response.status, 416);
        assert_eq!(response.headers["content-range"], "bytes */16");
    }
    assert_eq!(grant.stats().bytes_read, 0);
    server.release(&url);
}

#[tokio::test]
async fn capability_urls_reject_external_origins_traversal_and_revoked_access() {
    let fixture = Fixture::new(16);
    let server = Server::start().await.unwrap();
    let url = server.grant(fixture.0.clone()).await.unwrap();
    let path = route(&server, &url);
    for extra in [
        "Origin: https://evil.example\r\n",
        "Origin: null\r\n",
        "Origin: http://tauri.localhost.evil.example\r\n",
        "Referer: https://evil.example/player\r\n",
        "Host: attacker.example\r\n",
    ] {
        let response = request(&server, &path, "GET", extra).await;
        assert!(
            matches!(response.status, 400 | 403),
            "Unexpected response for rejected request: {}",
            response.status
        );
    }
    for path in [
        "/replay/../../secret.mp4",
        "/replay/%2e%2e%2fsecret",
        "/replay/guess",
        "/replay/0000000000000000000000000000000000000000000000000000000000000000",
    ] {
        assert_eq!(request(&server, path, "GET", "").await.status, 404);
    }
    let response = request(&server, &path, "HEAD", "Origin: http://tauri.localhost\r\n").await;
    assert_eq!(response.status, 200);
    assert_eq!(
        response.headers["access-control-allow-origin"],
        "http://tauri.localhost"
    );
    assert_eq!(request(&server, &path, "POST", "").await.status, 405);
    let grant = grant_for(&server, &url);
    server.release(&format!("{url}?invalid"));
    assert!(!grant.revoked.load(Ordering::Acquire));
    server.release(&url);
    assert!(grant.revoked.load(Ordering::Acquire));
    assert_eq!(request(&server, &path, "GET", "").await.status, 404);
    assert_eq!(grant.stats().bytes_read, 0);
}

#[tokio::test]
async fn grant_count_is_bounded_and_idle_access_expires() {
    let fixture = Fixture::new(16);
    let server = Server::start().await.unwrap();
    let mut urls = Vec::new();
    for _ in 0..MAX_GRANTS {
        urls.push(server.grant(fixture.0.clone()).await.unwrap());
    }
    assert!(server.grant(fixture.0.clone()).await.is_err());
    let first = grant_for(&server, &urls[0]);
    first.last_used.store(0, Ordering::Relaxed);
    assert!(server.find(server.token(&urls[0]).unwrap()).is_none());
    assert!(first.revoked.load(Ordering::Acquire));
    let replacement = server.grant(fixture.0.clone()).await.unwrap();
    assert_ne!(replacement, urls[0]);
    for url in urls {
        server.release(&url);
    }
    server.release(&replacement);
}

#[tokio::test]
async fn empty_files_return_zero_length_without_attempting_reads() {
    let fixture = Fixture::new(0);
    let server = Server::start().await.unwrap();
    let url = server.grant(fixture.0.clone()).await.unwrap();
    let response = request(&server, &route(&server, &url), "GET", "").await;
    assert_eq!(response.status, 200);
    assert_eq!(response.headers["content-length"], "0");
    let response = request(&server, &route(&server, &url), "GET", "Range: bytes=0-\r\n").await;
    assert_eq!(response.status, 416);
    assert_eq!(grant_for(&server, &url).stats().bytes_read, 0);
    server.release(&url);
}

#[tokio::test]
async fn concurrent_ranges_do_not_share_a_sequential_file_cursor() {
    let fixture = Fixture::new(LARGE_FILE_BYTES);
    let server = Server::start().await.unwrap();
    let url = server.grant(fixture.0.clone()).await.unwrap();
    let path = route(&server, &url);
    for _ in 0..16 {
        let (mut head, mut tail) = tokio::join!(
            request(&server, &path, "GET", "Range: bytes=0-7\r\n"),
            request(&server, &path, "GET", "Range: bytes=-8\r\n")
        );
        let mut first = [0; 8];
        let mut last = [0; 8];
        head.body.read_exact(&mut first).await.unwrap();
        tail.body.read_exact(&mut last).await.unwrap();
        assert_eq!(&first, b"headTEST");
        assert_eq!(&last, b"tailTEST");
    }
    server.release(&url);
}

#[tokio::test]
async fn releasing_access_stops_the_stream_before_another_read() {
    use futures_core::Stream;
    use std::future::poll_fn;

    let fixture = Fixture::new(LARGE_FILE_BYTES);
    let server = Server::start().await.unwrap();
    let url = server.grant(fixture.0.clone()).await.unwrap();
    let grant = grant_for(&server, &url);
    let global = server.slots.clone().try_acquire_owned().unwrap();
    let local = grant.slots.clone().try_acquire_owned().unwrap();
    let mut body = Box::pin(stream::FileStream::new(
        grant.clone(),
        0,
        LARGE_FILE_BYTES,
        global,
        local,
        Arc::default(),
    ));
    let first = poll_fn(|cx| body.as_mut().poll_next(cx))
        .await
        .unwrap()
        .unwrap();
    assert_eq!(first.len(), stream::READ_BUFFER_BYTES);
    assert_eq!(grant.stats().bytes_read, stream::READ_BUFFER_BYTES as u64);
    server.release(&url);
    let next = poll_fn(|cx| body.as_mut().poll_next(cx)).await.unwrap();
    assert_eq!(
        next.unwrap_err().kind(),
        std::io::ErrorKind::PermissionDenied
    );
    assert!(poll_fn(|cx| body.as_mut().poll_next(cx)).await.is_none());
    drop(body);
    drained(&grant).await;
    assert_eq!(grant.stats().bytes_read, stream::READ_BUFFER_BYTES as u64);
    assert_eq!(server.slots.available_permits(), MAX_ACTIVE_REQUESTS);
}

#[tokio::test]
async fn simultaneous_read_limits_fail_fast_without_disk_reads() {
    let fixture = Fixture::new(16);
    let server = Server::start().await.unwrap();
    let url = server.grant(fixture.0.clone()).await.unwrap();
    let grant = grant_for(&server, &url);
    let local = grant
        .slots
        .clone()
        .acquire_many_owned(MAX_REQUESTS_PER_GRANT as u32)
        .await
        .unwrap();
    let response = request(&server, &route(&server, &url), "GET", "").await;
    assert_eq!(response.status, 429);
    assert_eq!(grant.stats().bytes_read, 0);
    drop(local);
    let global = server
        .slots
        .clone()
        .acquire_many_owned(MAX_ACTIVE_REQUESTS as u32)
        .await
        .unwrap();
    let response = request(&server, &route(&server, &url), "GET", "").await;
    assert_eq!(response.status, 429);
    assert_eq!(grant.stats().bytes_read, 0);
    drop(global);
    server.release(&url);
}

#[tokio::test]
async fn replacement_of_a_path_does_not_change_an_open_capability() {
    let fixture = Fixture::new(16);
    let server = Server::start().await.unwrap();
    let url = server.grant(fixture.0.clone()).await.unwrap();
    let replacement = fixture.0.with_extension("replacement.mp4");
    std::fs::write(&replacement, b"new file content").unwrap();
    std::fs::rename(&replacement, &fixture.0).unwrap();
    let mut response = request(
        &server,
        &route(&server, &url),
        "GET",
        "Range: bytes=0-7\r\n",
    )
    .await;
    let mut first = [0; 8];
    response.body.read_exact(&mut first).await.unwrap();
    assert_eq!(
        &first, b"headTEST",
        "A capability remains pinned to its originally authorized file"
    );
    server.release(&url);
}

#[test]
fn host_and_origin_allowlists_match_complete_authorities() {
    let mut headers = HeaderMap::new();
    headers.insert(header::HOST, HeaderValue::from_static("127.0.0.1:1234"));
    assert!(trusted_headers(&headers, "127.0.0.1:1234"));
    assert!(!trusted_headers(&headers, "127.0.0.1:12345"));
    for origin in [
        "http://tauri.localhost",
        "https://tauri.localhost",
        "tauri://localhost",
    ] {
        headers.insert(header::ORIGIN, HeaderValue::from_static(origin));
        assert!(trusted_headers(&headers, "127.0.0.1:1234"));
    }
    for origin in [
        "http://localhost:9999",
        "http://tauri.localhost:80",
        "http://tauri.localhost/",
        "https://corneta.live",
        "null",
    ] {
        headers.insert(header::ORIGIN, HeaderValue::from_static(origin));
        assert!(!trusted_headers(&headers, "127.0.0.1:1234"));
    }
    headers.insert(
        header::ORIGIN,
        HeaderValue::from_static("http://localhost:1420"),
    );
    assert_eq!(
        trusted_headers(&headers, "127.0.0.1:1234"),
        cfg!(debug_assertions)
    );
}

#[tokio::test]
async fn revocation_frees_backpressured_slots_and_files_while_clients_keep_sockets_open() {
    let fixture = Fixture::new(LARGE_FILE_BYTES);
    let server = Server::start().await.unwrap();
    for revoke_path in [false, true] {
        let mut clients = Vec::new();
        let mut urls = Vec::new();
        let mut grants = Vec::new();
        for _ in 0..MAX_ACTIVE_REQUESTS {
            let url = server.grant(fixture.0.clone()).await.unwrap();
            grants.push(Arc::downgrade(&grant_for(&server, &url)));
            let response = request(&server, &route(&server, &url), "GET", "").await;
            assert_eq!(response.status, 200);
            clients.push(response);
            urls.push(url);
        }
        assert_eq!(server.slots.available_permits(), 0);
        let read_bytes = || {
            grants
                .iter()
                .filter_map(Weak::upgrade)
                .map(|grant| grant.stats().bytes_read)
                .sum::<u64>()
        };
        tokio::time::timeout(Duration::from_secs(5), async {
            loop {
                let before = read_bytes();
                tokio::time::sleep(Duration::from_millis(100)).await;
                if before > 0 && read_bytes() == before {
                    break;
                }
            }
        })
        .await
        .expect("Unread clients eventually backpressure bounded socket buffers");

        if revoke_path {
            server.revoke_path(&fixture.0);
        } else {
            for url in &urls {
                server.release(url);
            }
        }
        tokio::time::timeout(Duration::from_secs(5), async {
            while server.slots.available_permits() != MAX_ACTIVE_REQUESTS
                || grants.iter().any(|grant| grant.strong_count() != 0)
            {
                tokio::time::sleep(Duration::from_millis(10)).await;
            }
        }).await.expect("Revocation closes stalled responses and frees their file handles without client activity");
        assert_eq!(
            clients.len(),
            MAX_ACTIVE_REQUESTS,
            "Clients remained connected and unread until native resources were freed"
        );
        let fresh = server.grant(fixture.0.clone()).await.unwrap();
        let response = request(
            &server,
            &route(&server, &fresh),
            "GET",
            "Range: bytes=0-7\r\n",
        )
        .await;
        assert_eq!(
            response.status, 206,
            "New playback is not starved by released clients"
        );
        server.release(&fresh);
        drop(clients);
    }
}

#[tokio::test]
async fn releasing_a_completed_grant_does_not_abort_a_reused_connection() {
    let fixture = Fixture::new(LARGE_FILE_BYTES);
    let server = Server::start().await.unwrap();
    let first = server.grant(fixture.0.clone()).await.unwrap();
    let second = server.grant(fixture.0.clone()).await.unwrap();
    let first_grant = grant_for(&server, &first);
    let second_grant = grant_for(&server, &second);
    let mut socket = TcpStream::connect(&server.authority).await.unwrap();
    socket
        .write_all(
            format!(
                "GET {} HTTP/1.1\r\nHost: {}\r\nRange: bytes=0-7\r\n\r\n",
                route(&server, &first),
                server.authority
            )
            .as_bytes(),
        )
        .await
        .unwrap();
    let mut response = receive(BufReader::new(socket)).await;
    assert_eq!(response.status, 206);
    let mut bytes = [0; 8];
    response.body.read_exact(&mut bytes).await.unwrap();
    drained(&first_grant).await;
    response
        .body
        .get_mut()
        .write_all(
            format!(
                "GET {} HTTP/1.1\r\nHost: {}\r\n\r\n",
                route(&server, &second),
                server.authority
            )
            .as_bytes(),
        )
        .await
        .unwrap();
    let response = receive(response.body).await;
    assert_eq!(response.status, 200);
    server.release(&first);
    tokio::time::sleep(Duration::from_millis(100)).await;
    assert_eq!(
        second_grant.stats().active_requests,
        1,
        "A completed grant cannot cancel a different replay on the same keepalive connection"
    );
    server.release(&second);
    drained(&second_grant).await;
    drop(response);
}

fn fragmented_recording(count: u32, indexed: bool) -> Vec<u8> {
    fn atom(kind: &[u8; 4], body: &[u8]) -> Vec<u8> {
        [
            ((body.len() + 8) as u32).to_be_bytes().as_slice(),
            kind,
            body,
        ]
        .concat()
    }
    fn words(values: &[u32]) -> Vec<u8> {
        values.iter().flat_map(|n| n.to_be_bytes()).collect()
    }
    fn fragment(time: u32) -> Vec<u8> {
        let tfhd = atom(b"tfhd", &words(&[0x020038, 1, 1000, 4, 0x02000000]));
        let tfdt = atom(b"tfdt", &words(&[0x01000000, 0, time]));
        let trun = atom(b"trun", &words(&[1, 1, 108]));
        let traf = atom(b"traf", &[tfhd, tfdt, trun].concat());
        let moof = atom(
            b"moof",
            &[atom(b"mfhd", &words(&[0, time / 1000 + 1])), traf].concat(),
        );
        assert_eq!(moof.len() + 8, 108);
        [moof, atom(b"mdat", &time.to_be_bytes())].concat()
    }
    let tkhd = atom(b"tkhd", &words(&[3, 0, 0, 1]));
    let mdhd = atom(b"mdhd", &words(&[0, 0, 0, 1000]));
    let trak = atom(b"trak", &[tkhd, atom(b"mdia", &mdhd)].concat());
    let moov = atom(
        b"moov",
        &[atom(b"mvhd", &[]), trak, atom(b"mvex", &[])].concat(),
    );
    let mut bytes = [atom(b"ftyp", b"iso5"), moov].concat();
    let mut table = words(&[1 << 24, 1, 0, count]);
    for i in 0..count {
        table.extend((u64::from(i) * 1000).to_be_bytes());
        table.extend((bytes.len() as u64).to_be_bytes());
        table.extend([1, 1, 1]);
        bytes.extend(fragment(i * 1000));
    }
    if indexed {
        let tfra = atom(b"tfra", &table);
        let mfro = atom(b"mfro", &words(&[0, 24 + tfra.len() as u32]));
        bytes.extend(atom(b"mfra", &[tfra, mfro].concat()));
    }
    bytes
}

#[test]
fn a_closed_recording_uses_the_seek_table_instead_of_reading_each_fragment() {
    use std::io::{Cursor, Read};

    struct Measured(Cursor<Vec<u8>>, usize);
    impl Read for Measured {
        fn read(&mut self, buffer: &mut [u8]) -> std::io::Result<usize> {
            self.1 += 1;
            Read::read(&mut self.0, buffer)
        }
    }
    impl Seek for Measured {
        fn seek(&mut self, position: SeekFrom) -> std::io::Result<u64> {
            self.0.seek(position)
        }
    }

    let mut source = Measured(Cursor::new(fragmented_recording(896, true)), 0);
    let length = source.0.get_ref().len() as u64;
    let indexed = fragment_index::build(&mut source, length).unwrap();
    assert!(source.1 <= 5, "Read {} times for 896 fragments", source.1);
    let raw = fragmented_recording(896, false);
    let scanned = fragment_index::build(&mut Cursor::new(&raw), raw.len() as u64).unwrap();
    let mut unclosed = Measured(Cursor::new(raw), 0);
    let length = unclosed.0.get_ref().len() as u64;
    assert_eq!(sequential_remux_seconds(&mut unclosed, length), None);
    assert!(unclosed.1 <= 3, "Remux must not scan an interrupted file");
    assert_eq!(indexed.prefix, scanned.prefix);
    assert_eq!(indexed.length, scanned.length);
}

#[test]
fn inconsistent_seek_tables_cannot_override_the_fragment_boundaries() {
    let bytes = fragmented_recording(5, true);
    let table = bytes.windows(4).rposition(|w| w == b"tfra").unwrap() + 4;
    let rows = table + 16;
    for (offset, value) in [
        (table, 0),
        (table + 4, 2),
        (table + 8, 1),
        (table + 12, u32::MAX),
        (rows + 4, 23),
        (rows + 12, 0),
        (rows + 19 + 4, 999),
        (rows + 19 + 12, 1),
        (rows + 38 + 4, 1000),
        (rows + 38 + 12, 0),
        (rows + 38 + 15, 0),
        (rows + 76 + 4, 4001),
        (rows + 76 + 12, u32::MAX),
        (bytes.len() - 4, u32::MAX),
    ] {
        let mut invalid = bytes.clone();
        invalid[offset..offset + 4].copy_from_slice(&value.to_be_bytes());
        assert!(
            fragment_index::build(&mut std::io::Cursor::new(&invalid), invalid.len() as u64)
                .is_none(),
            "Accepted corrupt table at offset {offset}"
        );
    }
}

#[test]
fn unsafe_fragment_layouts_fall_back_to_the_original_recording() {
    let original = fragmented_recording(2, true);
    let build =
        |data: &[u8]| fragment_index::build(&mut std::io::Cursor::new(data), data.len() as u64);
    let complete = fragmented_recording(2, false);
    assert!(
        build(&complete).is_some(),
        "Complete fragments survive an absent trailer"
    );
    for length in 0..complete.len() {
        assert!(
            build(&original[..length]).is_none(),
            "Partial fragment at {length}"
        );
    }
    for (kind, offset, value) in [
        (b"tfhd", 4, 0x38),
        (b"tfhd", 8, 42),
        (b"tfhd", 12, 0),
        (b"tfhd", 16, u32::MAX),
        (b"tfhd", 20, 0x01010000),
        (b"trun", 4, 0x200),
        (b"trun", 8, u32::MAX),
        (b"trun", 12, 8),
        (b"tfdt", 12, 5555),
        (b"mdhd", 16, 0),
    ] {
        let mut data = original.clone();
        let position = data.windows(4).rposition(|v| v == kind).unwrap() + offset;
        data[position..position + 4].copy_from_slice(&u32::to_be_bytes(value));
        assert!(
            build(&data).is_none(),
            "Unsupported {kind:?} field at {offset}"
        );
    }
}

#[tokio::test]
async fn indexed_ranges_span_the_synthetic_prefix_and_original_fragment_data() {
    let original = fragmented_recording(2, true);
    let fixture = Fixture::new(0);
    std::fs::write(&fixture.0, &original).unwrap();
    let server = Server::start().await.unwrap();
    let url = server.grant(fixture.0.clone()).await.unwrap();
    let path = route(&server, &url);
    let first = original.windows(4).position(|w| w == b"moof").unwrap() - 4;
    let mut expected = original[..first].to_vec();
    for word in [
        64,
        u32::from_be_bytes(*b"sidx"),
        1 << 24,
        1,
        1000,
        0,
        0,
        0,
        0,
        2,
        112,
        1000,
        1 << 31,
        112,
        1000,
        1 << 31,
    ] {
        expected.extend(word.to_be_bytes());
    }
    expected.extend(&fragmented_recording(2, false)[first..]);
    let head = request(&server, &path, "HEAD", "").await;
    assert_eq!(head.headers["content-length"], expected.len().to_string());
    for (start, end) in [
        (0, expected.len()),
        (first + 1, first + 22),
        (first + 60, first + 72),
        (first + 64, first + 70),
        (expected.len() - 4, expected.len()),
    ] {
        let mut response = request(
            &server,
            &path,
            "GET",
            &format!("Range: bytes={start}-{}\r\n", end - 1),
        )
        .await;
        assert_eq!(response.status, 206);
        assert_eq!(
            response.headers["content-range"],
            format!("bytes {start}-{}/{}", end - 1, expected.len())
        );
        let mut data = Vec::new();
        response.body.read_to_end(&mut data).await.unwrap();
        assert_eq!(data, &expected[start..end]);
    }
    assert_eq!(std::fs::read(&fixture.0).unwrap(), original);
    server.release(&url);
}

#[test]
#[ignore = "requires verified ffmpeg in a disposable contributor checkout"]
fn virtual_seek_index_matches_ffmpeg_for_video_and_stereo_aac() {
    let directory = tempfile::tempdir().unwrap();
    let ffmpeg = |args: &[&str]| {
        let mut program = std::process::Command::new("ffmpeg");
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            program.creation_flags(0x08000000);
        }
        let output = program
            .current_dir(directory.path())
            .args(["-hide_banner", "-nostdin", "-loglevel", "error", "-y"])
            .args(args)
            .output()
            .unwrap();
        assert!(
            output.status.success(),
            "Media fixture failed: {}",
            String::from_utf8_lossy(&output.stderr)
        );
    };
    for (rate, key_interval, b_frames) in [
        ("30", "60", "2"),
        ("30", "60", "3"),
        ("60000/1001", "120", "2"),
        ("60", "240", "3"),
        ("30", "180", "2"),
    ] {
        ffmpeg(&[
            "-f",
            "lavfi",
            "-i",
            &format!("testsrc2=s=320x180:r={rate}:d=9.25"),
            "-f",
            "lavfi",
            "-i",
            "sine=sample_rate=48000:duration=9.25",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-bf",
            b_frames,
            "-g",
            key_interval,
            "-sc_threshold",
            "0",
            "-c:a",
            "aac",
            "-ac",
            "2",
            "source.flv",
        ]);
        for audio in ["-an", "-sn"] {
            let original = directory.path().join("original.mp4");
            for (name, flags) in [
                (
                    "original.mp4",
                    "+frag_keyframe+empty_moov+default_base_moof",
                ),
                (
                    "expected.mp4",
                    "+frag_keyframe+empty_moov+default_base_moof+global_sidx+skip_trailer",
                ),
            ] {
                ffmpeg(&[
                    "-i",
                    "source.flv",
                    audio,
                    "-c",
                    "copy",
                    "-movflags",
                    flags,
                    name,
                ]);
            }
            let bytes = std::fs::read(original).unwrap();
            let index =
                fragment_index::build(&mut std::io::Cursor::new(&bytes), bytes.len() as u64)
                    .expect("Expected an index for the recorder's fragmented layout");
            let seconds =
                sequential_remux_seconds(&mut std::io::Cursor::new(&bytes), bytes.len() as u64);
            assert_eq!(
                seconds,
                (audio == "-sn" && key_interval != "180").then_some(10),
                "Sequential remux eligibility at {rate} fps, GOP {key_interval}, {audio}"
            );
            let mut view = index.prefix.to_vec();
            view.extend(
                &bytes[view.len() - index.inserted as usize
                    ..(index.length - index.inserted) as usize],
            );
            let reference = std::fs::read(directory.path().join("expected.mp4")).unwrap();
            assert_eq!(view.len(), reference.len());
            assert_eq!(
            view.iter().zip(reference).position(|(a, b)| *a != b),
            None,
            "Virtual view differs from FFmpeg for {rate} fps, GOP {key_interval}, {b_frames} B-frames, {audio}"
        );
            if audio == "-sn" {
                let second = bytes.windows(4).rposition(|b| b == b"tfra").unwrap();
                let mut mismatched = bytes;
                // Keep the table monotonic while moving the audio track's final fragment by one byte.
                let table_bytes =
                    u32::from_be_bytes(mismatched[second - 4..second].try_into().unwrap());
                mismatched[second + table_bytes as usize - 8] ^= 1;
                assert!(fragment_index::build(
                    &mut std::io::Cursor::new(&mismatched),
                    mismatched.len() as u64
                )
                .is_none());
            }
        }
    }
}
