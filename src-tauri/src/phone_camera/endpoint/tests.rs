use std::collections::VecDeque;

use sha2::{Digest, Sha256};

use super::*;

const HIDDEN: &str = "0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0.local";

/// Corneta with the camera on, out of reach of the network.
struct Home {
    link: Link,
    port: u16,
    relay: Arc<Relay>,
    phone: watch::Receiver<Option<Phone>>,
    stop: watch::Sender<bool>,
    running: tokio::task::JoinHandle<()>,
}

impl Home {
    async fn open() -> Self {
        let link = Link::new().unwrap();
        let relay = Arc::<Relay>::default();
        let (phone_tx, phone) = watch::channel(None);
        let (stop, stopped) = watch::channel(false);
        let here = (Ipv4Addr::LOCALHOST, 0);
        let endpoint = Endpoint::open(here, link.clone(), relay.clone(), phone_tx)
            .await
            .unwrap();
        Self {
            port: endpoint.port(),
            running: tokio::spawn(endpoint.run(stopped)),
            link,
            relay,
            phone,
            stop,
        }
    }

    fn page(&self, id: &str) -> Page {
        let (tx, inbox) = mpsc::channel(QUEUE);
        let mut member = Member::new(&self.relay, tx);
        member.join(Seat {
            room: ROOM,
            id,
            role: "obs",
            name: "",
            secret: "s",
        });
        let mut page = Page { member, inbox };
        assert_eq!(page.heard()["t"], "welcome");
        page
    }

    /// A phone that read the code and said who it is.
    async fn phone(&self, id: &str, proto: Protocol) -> Browser {
        let mut phone = Browser::call(&self.link, self.port, proto).await;
        assert!(phone.opens(Duration::from_secs(10)).await, "{proto}");
        phone.say(json!({
            "t": "hello", "v": 1, "key": self.link.key(), "id": id, "name": id.to_uppercase(),
        }));
        assert_eq!(phone.hears().await, json!({ "t": "hello", "v": 1 }));
        phone
    }

    async fn phone_is(&mut self, name: &str, live: bool) {
        let name = name.to_owned();
        let wanted = Some(Phone { name, live });
        let wait = self.phone.wait_for(|phone| *phone == wanted);
        soon(wait).await.unwrap();
    }
}

struct Page {
    member: Member,
    inbox: mpsc::Receiver<String>,
}

impl Page {
    fn heard(&mut self) -> Value {
        serde_json::from_str(&self.inbox.try_recv().expect("a message")).unwrap()
    }

    async fn hears(&mut self) -> Value {
        serde_json::from_str(&soon(self.inbox.recv()).await.unwrap()).unwrap()
    }
}

/// The browser's side of the connection, with only what the code says.
struct Browser {
    rtc: Rtc,
    wire: Wire,
    server: SocketAddr,
    channel: Option<ChannelId>,
    heard: VecDeque<Value>,
    closed: bool,
}

enum Wire {
    Udp(UdpSocket),
    Tcp(TcpStream, Vec<u8>),
}

impl Wire {
    fn proto(&self) -> Protocol {
        match self {
            Self::Udp(_) => Protocol::Udp,
            Self::Tcp(..) => Protocol::Tcp,
        }
    }

    async fn send(&mut self, packet: &[u8]) {
        match self {
            Self::Udp(socket) => {
                let _ = socket.send(packet).await;
            }
            Self::Tcp(stream, _) => {
                let frame = [&(packet.len() as u16).to_be_bytes()[..], packet].concat();
                let _ = stream.write_all(&frame).await;
            }
        }
    }

    async fn receive(&mut self) -> Vec<u8> {
        match self {
            Self::Udp(socket) => {
                let mut packet = vec![0; MAX_PACKET];
                let length = socket.recv(&mut packet).await.unwrap_or(0);
                packet.truncate(length);
                packet
            }
            Self::Tcp(stream, read) => loop {
                if let Some(length) = read.first_chunk::<2>() {
                    let end = 2 + usize::from(u16::from_be_bytes(*length));
                    if read.len() >= end {
                        return read.drain(..end).skip(2).collect();
                    }
                }
                if stream.read_buf(read).await.unwrap_or(0) == 0 {
                    std::future::pending::<()>().await;
                }
            },
        }
    }
}

impl Browser {
    async fn call(link: &Link, port: u16, proto: Protocol) -> Self {
        let server = SocketAddr::from((Ipv4Addr::LOCALHOST, port));
        let (wire, local) = if proto == Protocol::Udp {
            let socket = UdpSocket::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
            socket.connect(server).await.unwrap();
            let local = socket.local_addr().unwrap();
            (Wire::Udp(socket), Candidate::host(local, "udp").unwrap())
        } else {
            let stream = TcpStream::connect(server).await.unwrap();
            let local = Candidate::builder()
                .tcp()
                .host(stream.local_addr().unwrap())
                .tcptype(TcpType::Active);
            (Wire::Tcp(stream, Vec::new()), local.build().unwrap())
        };
        let remote = if proto == Protocol::Udp {
            Candidate::host(server, "udp").unwrap()
        } else {
            let remote = Candidate::builder().tcp().host(server);
            remote.tcptype(TcpType::Passive).build().unwrap()
        };
        let crypto = Arc::new(str0m::crypto::from_feature_flags());
        let mut rtc = RtcConfig::new()
            .set_crypto_provider(crypto)
            .clear_codecs()
            .build(Instant::now());
        rtc.add_local_candidate(local);
        rtc.add_remote_candidate(remote);
        let mut api = rtc.direct_api();
        api.set_ice_controlling(true);
        api.set_remote_ice_credentials(link.ice());
        api.set_remote_fingerprint(Fingerprint {
            hash_func: "sha-256".into(),
            bytes: Sha256::digest(&link.cert.certificate).to_vec(),
        });
        api.start_dtls(true).unwrap();
        api.start_sctp(true);
        api.create_data_channel(ChannelConfig {
            negotiated: Some(0),
            ..Default::default()
        });
        Self {
            rtc,
            wire,
            server,
            channel: None,
            heard: VecDeque::new(),
            closed: false,
        }
    }

    async fn step(&mut self) {
        let wake = loop {
            match self.rtc.poll_output().unwrap() {
                Output::Timeout(at) => break at,
                Output::Transmit(packet) => self.wire.send(&packet.contents).await,
                Output::Event(Event::ChannelOpen(id, _)) => self.channel = Some(id),
                Output::Event(Event::ChannelData(data)) => {
                    let message = serde_json::from_slice(&data.data).unwrap();
                    self.heard.push_back(message);
                }
                Output::Event(Event::ChannelClose(_) | Event::Closed) => self.closed = true,
                Output::Event(_) => {}
            }
        };
        let proto = self.wire.proto();
        let soon = Instant::now() + Duration::from_millis(20);
        let packet = tokio::select! {
            packet = self.wire.receive() => Some(packet),
            () = tokio::time::sleep_until(wake.min(soon).into()) => None,
        };
        let now = Instant::now();
        if let Some(packet) = packet {
            let here = match &self.wire {
                Wire::Udp(socket) => socket.local_addr().unwrap(),
                Wire::Tcp(stream, _) => stream.local_addr().unwrap(),
            };
            let packet = Receive::new(proto, self.server, here, &packet).unwrap();
            let _ = self.rtc.handle_input(Input::Receive(now, packet));
        }
        let _ = self.rtc.handle_input(Input::Timeout(now));
    }

    async fn opens(&mut self, patience: Duration) -> bool {
        let open = async {
            while self.channel.is_none() {
                self.step().await;
            }
        };
        tokio::time::timeout(patience, open).await.is_ok()
    }

    async fn hears(&mut self) -> Value {
        soon(async {
            loop {
                if let Some(message) = self.heard.pop_front() {
                    return message;
                }
                self.step().await;
            }
        })
        .await
    }

    fn say(&mut self, message: Value) {
        let text = message.to_string();
        let channel = self.channel.expect("an open channel");
        let mut channel = self.rtc.channel(channel).expect("an open channel");
        assert!(channel.write(false, text.as_bytes()).unwrap());
    }

    /// Keeps the browser going while something else is waited for.
    async fn while_waiting<T>(&mut self, other: impl std::future::Future<Output = T>) -> T {
        tokio::pin!(other);
        loop {
            tokio::select! {
                result = &mut other => return result,
                () = self.step() => {}
            }
        }
    }
}

async fn soon<T>(wanted: impl std::future::Future<Output = T>) -> T {
    let patience = Duration::from_secs(10);
    tokio::time::timeout(patience, wanted)
        .await
        .expect("it took too long")
}

#[tokio::test]
async fn a_phone_that_read_the_code_meets_the_page_in_obs() {
    for proto in [Protocol::Udp, Protocol::Tcp] {
        let mut home = Home::open().await;
        let mut page = home.page("page");
        let mut phone = home.phone("ana", proto).await;
        let seated = json!({ "peerId": "page", "role": "obs", "name": "" });
        assert_eq!(
            phone.hears().await,
            json!({ "t": "welcome", "peers": [seated] })
        );
        let arrived = json!({ "peerId": "ana", "role": "camera", "name": "ANA" });
        assert_eq!(page.heard(), json!({ "t": "peer-join", "peer": arrived }));
        home.phone_is("ANA", false).await;

        // Each one gets the address the other really has.
        let candidate = |host: &str| json!({ "ice": format!("1 udp 99 {host} 5000 typ host") });
        phone.say(json!({ "t": "signal", "to": "page", "data": candidate(HIDDEN) }));
        assert_eq!(
            phone.while_waiting(page.hears()).await,
            json!({ "t": "signal", "from": "ana", "data": candidate("127.0.0.1") })
        );
        let answer = json!({ "t": "signal", "to": "ana", "data": candidate(HIDDEN) });
        page.member.receive(&answer);
        assert_eq!(
            phone.hears().await,
            json!({ "t": "signal", "from": "page", "data": candidate("127.0.0.1") })
        );

        phone.say(json!({ "t": "ping" }));
        assert_eq!(phone.hears().await, json!({ "t": "pong" }));
        phone.say(json!({ "t": "live", "on": true }));
        phone.while_waiting(home.phone_is("ANA", true)).await;

        phone.rtc.close().unwrap();
        assert_eq!(
            phone.while_waiting(page.hears()).await,
            json!({ "t": "peer-leave", "peerId": "ana" })
        );
        soon(home.phone.wait_for(Option::is_none)).await.unwrap();
        home.stop.send_replace(true);
        soon(home.running).await.unwrap();
    }
}

#[tokio::test]
async fn only_who_read_the_code_gets_in() {
    let home = Home::open().await;
    let mut page = home.page("page");
    let other = Link::new().unwrap();

    let mut stranger = Browser::call(&other, home.port, Protocol::Udp).await;
    assert!(
        !stranger.opens(Duration::from_millis(700)).await,
        "the password is wrong"
    );

    // Somebody in the middle of the connection may open the channel, and does not know the key.
    let mut stranger = Browser::call(&home.link, home.port, Protocol::Udp).await;
    assert!(stranger.opens(Duration::from_secs(10)).await);
    stranger.say(json!({ "t": "signal", "to": "page", "data": 1 }));
    stranger.say(json!({ "t": "hello", "v": 1, "key": other.key(), "id": "x" }));
    assert_eq!(stranger.hears().await, json!({ "t": "refused" }));
    stranger.say(json!({ "t": "hello", "v": 1, "key": home.link.key(), "id": "x" }));
    soon(async {
        while !stranger.closed {
            stranger.step().await;
        }
    })
    .await;
    assert!(page.inbox.try_recv().is_err(), "the page heard of it");
    assert!(home.phone.borrow().is_none());
}

#[tokio::test]
async fn the_newest_phone_takes_the_camera_over() {
    let mut home = Home::open().await;
    let mut page = home.page("page");
    let mut first = home.phone("ana", Protocol::Udp).await;
    assert_eq!(first.hears().await["t"], "welcome");
    let second = home.phone("bia", Protocol::Udp);
    let mut second = first.while_waiting(second).await;
    assert_eq!(second.hears().await["t"], "welcome");

    assert_eq!(first.hears().await, json!({ "t": "replaced" }));
    let heard: Vec<Value> = std::iter::from_fn(|| page.inbox.try_recv().ok())
        .map(|text| serde_json::from_str(&text).unwrap())
        .collect();
    let steps: Vec<_> = heard
        .iter()
        .map(|said| said["t"].as_str().unwrap())
        .collect();
    assert_eq!(steps, ["peer-join", "peer-join", "peer-leave"]);
    assert_eq!(heard[2]["peerId"], "ana");
    home.phone_is("BIA", false).await;

    // What the first one still says counts for nothing.
    first.say(json!({ "t": "live", "on": true }));
    second.say(json!({ "t": "signal", "to": "page", "data": 2 }));
    let heard = async {
        tokio::join!(
            first.while_waiting(tokio::time::sleep(Duration::from_millis(200))),
            second.while_waiting(page.hears())
        )
    };
    assert_eq!(heard.await.1["from"], "bia");
    home.phone_is("BIA", false).await;
}

#[tokio::test]
async fn a_phone_that_goes_quiet_is_let_go() {
    let home = Home::open().await;
    let link = &home.link;
    let browser = Browser::call(link, home.port, Protocol::Udp).await;
    let source = browser.server;
    let now = Instant::now();
    let mut call = Call::new(browser.rtc, source, now);
    call.keep_time(now + LONGEST_SILENCE);
    assert!(!call.over, "it may still be saying who it is");

    let member = Member::new(&home.relay, mpsc::channel(QUEUE).0);
    call.seat = Some((member, mpsc::channel(QUEUE).1));
    call.heard = now + Duration::from_secs(1);
    call.keep_time(now + LONGEST_SILENCE);
    assert!(!call.over);
    call.keep_time(now + LONGEST_SILENCE + Duration::from_secs(1));
    assert!(call.over);

    let browser = Browser::call(link, home.port, Protocol::Udp).await;
    let mut call = Call::new(browser.rtc, source, now);
    call.keep_time(now + TIME_TO_SAY_HELLO);
    assert!(call.over, "it never said who it was");
}

#[tokio::test]
async fn a_call_from_the_internet_has_no_answer() {
    let link = Link::new().unwrap();
    let (phone, _) = watch::channel(None);
    let here = (Ipv4Addr::LOCALHOST, 0);
    let mut endpoint = Endpoint::open(here, link.clone(), Arc::default(), phone)
        .await
        .unwrap();
    let mut browser = Browser::call(&link, endpoint.port(), Protocol::Udp).await;
    browser
        .rtc
        .handle_input(Input::Timeout(Instant::now()))
        .unwrap();
    let call = loop {
        if let Output::Transmit(packet) = browser.rtc.poll_output().unwrap() {
            break packet.contents;
        }
    };
    let mut rings = |from: &str| endpoint.receive(Protocol::Udp, from.parse().unwrap(), &call);
    assert!(!rings("8.8.8.8:5000"));
    assert!(rings("192.168.0.30:5000"));
}

#[test]
fn only_hidden_addresses_are_replaced() {
    let phone = "192.168.0.30".parse().unwrap();
    let said =
        format!("a=candidate:1 1 udp 99 {HIDDEN} 5000 typ host a=candidate:2 10.0.0.1 x.local");
    assert_eq!(
        reveal(&said, phone),
        "a=candidate:1 1 udp 99 192.168.0.30 5000 typ host a=candidate:2 10.0.0.1 x.local"
    );
    assert_eq!(facing(Ipv4Addr::LOCALHOST.into()), Ipv4Addr::LOCALHOST);
}
