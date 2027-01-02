//! This computer's end of the connection with the phone: a WebRTC data channel over the local network
//! that needs nothing besides what the QR carries. It only moves messages; the picture goes straight
//! from the phone to OBS. Keep the messages aligned with web/lib/camera/computer.ts.

use std::borrow::Cow;
use std::collections::HashMap;
use std::io;
use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::sync::{Arc, LazyLock};
use std::time::{Duration, Instant};

use regex::Regex;
use serde::Serialize;
use serde_json::{json, Value};
use str0m::channel::{ChannelConfig, ChannelId};
use str0m::crypto::{CryptoProvider, Fingerprint};
use str0m::ice::StunMessage;
use str0m::net::{Protocol, Receive, TcpType, Transmit};
use str0m::{Candidate, Event, IceConnectionState, IceCreds, Input, Output, Rtc, RtcConfig};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream, UdpSocket};
use tokio::sync::{mpsc, watch};

use super::link::Link;
use super::ROOM;
use crate::relay::{Member, Relay, Seat, MAX_MESSAGE, QUEUE};

/// What the page on the phone may count on. It is always the newest one, and this computer may not be.
const PROTOCOL: u8 = 1;
const MAX_CALLS: usize = 4;
const MAX_TUBES: usize = 8;
/// Larger than any packet of the handshake or of a message, which WebRTC cuts to fit the network.
const MAX_PACKET: usize = 4096;
const TIME_TO_SAY_HELLO: Duration = Duration::from_secs(15);
/// The page sends a ping every two seconds while it can.
const LONGEST_SILENCE: Duration = Duration::from_secs(8);
const LAST_WORDS: Duration = Duration::from_millis(500);

/// The phone in charge of the camera.
#[derive(Serialize, Clone, PartialEq, Debug)]
pub struct Phone {
    pub name: String,
    /// Its picture is reaching OBS.
    pub live: bool,
}

/// A phone that knows the password, before and after it says who it is.
struct Call {
    rtc: Rtc,
    channel: Option<ChannelId>,
    source: SocketAddr,
    since: Instant,
    heard: Instant,
    /// Its place among the pages in OBS and what they say to it.
    seat: Option<(Member, mpsc::Receiver<String>)>,
    hangs_up_at: Option<Instant>,
    over: bool,
}

impl Call {
    fn new(rtc: Rtc, source: SocketAddr, now: Instant) -> Self {
        Self {
            rtc,
            channel: None,
            source,
            since: now,
            heard: now,
            seat: None,
            hangs_up_at: None,
            over: false,
        }
    }

    fn take(&mut self, input: Input) {
        self.over |= self.rtc.handle_input(input).is_err();
    }

    fn say(&mut self, text: &str) {
        let Some(mut channel) = self.channel.and_then(|id| self.rtc.channel(id)) else {
            return;
        };
        if !channel.write(false, text.as_bytes()).unwrap_or(false) {
            self.over = true;
        }
    }

    /// Tells the phone why before hanging up.
    fn dismiss(&mut self, why: &str) {
        self.seat = None;
        self.say(&json!({ "t": why }).to_string());
        self.hangs_up_at = Some(Instant::now() + LAST_WORDS);
    }

    fn keep_time(&mut self, now: Instant) {
        let lost = match self.seat {
            Some(_) => now.duration_since(self.heard) >= LONGEST_SILENCE,
            None => now.duration_since(self.since) >= TIME_TO_SAY_HELLO,
        };
        self.over |= lost || !self.rtc.is_alive();
        if self.hangs_up_at.is_some_and(|at| now >= at) {
            self.hangs_up_at = None;
            self.over |= self.rtc.close().is_err();
        }
        self.take(Input::Timeout(now));
    }
}

/// One TCP packet and who sent it, or `None` when they are gone.
type Frame = (SocketAddr, Option<Vec<u8>>);

enum Heard {
    Datagram(io::Result<(usize, SocketAddr)>),
    Visitor(io::Result<(TcpStream, SocketAddr)>),
    Frame(Option<Frame>),
    Room(String),
    Clock,
    Stop,
}

pub struct Endpoint {
    udp: UdpSocket,
    tcp: TcpListener,
    link: Link,
    relay: Arc<Relay>,
    phone: watch::Sender<Option<Phone>>,
    crypto: Arc<CryptoProvider>,
    calls: Vec<Call>,
    /// The phones that came through TCP.
    tubes: HashMap<SocketAddr, mpsc::Sender<Vec<u8>>>,
    frames: (mpsc::Sender<Frame>, mpsc::Receiver<Frame>),
}

impl Endpoint {
    /// UDP is what the connection prefers. TCP gets through where UDP is blocked, and it is what
    /// makes Windows ask whether the network may reach Corneta.
    pub async fn open(
        address: (Ipv4Addr, u16),
        link: Link,
        relay: Arc<Relay>,
        phone: watch::Sender<Option<Phone>>,
    ) -> io::Result<Self> {
        let tcp = TcpListener::bind(address).await?;
        let udp = UdpSocket::bind((address.0, tcp.local_addr()?.port())).await?;
        Ok(Self {
            udp,
            tcp,
            link,
            relay,
            phone,
            crypto: Arc::new(str0m::crypto::from_feature_flags()),
            calls: Vec::new(),
            tubes: HashMap::new(),
            frames: mpsc::channel(QUEUE),
        })
    }

    #[cfg(test)]
    fn port(&self) -> u16 {
        self.udp.local_addr().unwrap().port()
    }

    pub async fn run(mut self, mut stop: watch::Receiver<bool>) {
        let mut datagram = vec![0; MAX_PACKET];
        loop {
            let wake = self.advance().await;
            let heard = tokio::select! {
                _ = stop.wait_for(|stop| *stop) => Heard::Stop,
                received = self.udp.recv_from(&mut datagram) => Heard::Datagram(received),
                visitor = self.tcp.accept() => Heard::Visitor(visitor),
                frame = self.frames.1.recv() => Heard::Frame(frame),
                text = from_the_room(&mut self.calls) => Heard::Room(text),
                () = tokio::time::sleep_until(wake.into()) => Heard::Clock,
            };
            match heard {
                Heard::Datagram(Ok((length, source))) => {
                    self.receive(Protocol::Udp, source, &datagram[..length]);
                }
                Heard::Visitor(Ok((stream, source))) => self.welcome(stream, source),
                Heard::Frame(Some((source, Some(packet)))) => {
                    if !self.receive(Protocol::Tcp, source, &packet) {
                        self.tubes.remove(&source);
                    }
                }
                Heard::Frame(Some((source, None))) => {
                    self.tubes.remove(&source);
                }
                Heard::Room(text) => self.pass_to_the_phone(&text),
                // Windows reports here that an earlier packet found nobody.
                Heard::Datagram(Err(_)) | Heard::Visitor(Err(_)) => {
                    tokio::time::sleep(Duration::from_millis(10)).await;
                }
                Heard::Frame(None) | Heard::Clock => {}
                Heard::Stop => break,
            }
        }
        self.hang_up().await;
    }

    /// Lets every connection do what is due, and returns when the next one is.
    async fn advance(&mut self) -> Instant {
        let now = Instant::now();
        let mut wake = now + Duration::from_secs(1);
        let mut packets = Vec::new();
        let mut messages = Vec::new();
        for (at, call) in self.calls.iter_mut().enumerate() {
            call.keep_time(now);
            while !call.over {
                match call.rtc.poll_output() {
                    Ok(Output::Timeout(next)) => {
                        wake = wake.min(next);
                        break;
                    }
                    Ok(Output::Transmit(packet)) => packets.push(packet),
                    Ok(Output::Event(event)) => match event {
                        Event::ChannelOpen(id, _) => call.channel = Some(id),
                        Event::ChannelData(data) => messages.push((at, data.data)),
                        Event::ChannelClose(_)
                        | Event::Closed
                        | Event::IceConnectionStateChange(IceConnectionState::Disconnected) => {
                            call.over = true;
                        }
                        _ => {}
                    },
                    Err(_) => call.over = true,
                }
            }
        }
        for packet in packets {
            self.send(packet).await;
        }
        for (at, message) in &messages {
            self.listen(*at, message);
        }
        self.calls.retain(|call| !call.over);
        if self.calls.iter().all(|call| call.seat.is_none()) {
            self.phone.send_if_modified(|phone| phone.take().is_some());
        }
        // The answers to what was just heard are still to be sent.
        if messages.is_empty() {
            wake.max(now + Duration::from_millis(1))
        } else {
            now
        }
    }

    async fn send(&mut self, packet: Transmit) {
        if packet.proto == Protocol::Udp {
            let _ = self.udp.send_to(&packet.contents, packet.destination).await;
        } else if let Some(tube) = self.tubes.get(&packet.destination) {
            let _ = tube.try_send(packet.contents.into());
        }
    }

    /// Hands a packet to the connection it belongs to. Whoever knows the password starts a new one.
    fn receive(&mut self, proto: Protocol, source: SocketAddr, packet: &[u8]) -> bool {
        if !crate::deck::is_private_peer(source.ip()) {
            return false;
        }
        let now = Instant::now();
        let Ok(contents) = Receive::new(proto, source, self.label(), packet) else {
            return false;
        };
        let input = Input::Receive(now, contents);
        if let Some(call) = self.calls.iter_mut().find(|call| call.rtc.accepts(&input)) {
            call.take(input);
            return true;
        }
        let Some(phone) = self.caller(packet) else {
            return false;
        };
        let Some(rtc) = self.answer(phone, now) else {
            return false;
        };
        let mut call = Call::new(rtc, source, now);
        call.take(input);
        if self.calls.len() >= MAX_CALLS {
            if let Some(oldest) = self.calls.iter().position(|call| call.seat.is_none()) {
                self.calls.remove(oldest);
            }
        }
        self.calls.push(call);
        true
    }

    /// The name of a phone that starts to call, if it knows the password.
    fn caller(&self, packet: &[u8]) -> Option<String> {
        let message = StunMessage::parse(packet).ok()?;
        let (called, caller) = message.split_username()?;
        let ice = self.link.ice();
        let hmac = self.crypto.sha1_hmac_provider;
        (message.is_binding_request()
            && called == ice.ufrag
            && message.verify(ice.pass.as_bytes(), |key, parts| hmac.sha1_hmac(key, parts)))
        .then(|| caller.to_owned())
    }

    /// The library wants to know which of this computer's addresses a packet came to. Any one will do,
    /// as long as it is always the same, because the answer leaves through the same socket.
    fn label(&self) -> SocketAddr {
        (Ipv4Addr::LOCALHOST, super::LAN_PORT).into()
    }

    fn answer(&self, phone: String, now: Instant) -> Option<Rtc> {
        let mut rtc = RtcConfig::new()
            .set_crypto_provider(self.crypto.clone())
            .set_ice_lite(true)
            // The phone's certificate says nothing: its proof comes in the first message.
            .set_fingerprint_verification(false)
            .set_dtls_cert(self.link.cert.clone())
            .set_local_ice_credentials(self.link.ice())
            .clear_codecs()
            .build(now);
        let tcp = Candidate::builder().tcp().host(self.label());
        rtc.add_local_candidate(Candidate::host(self.label(), "udp").ok()?);
        rtc.add_local_candidate(tcp.tcptype(TcpType::Passive).build().ok()?);
        let mut api = rtc.direct_api();
        api.set_ice_controlling(false);
        api.set_remote_ice_credentials(IceCreds {
            ufrag: phone,
            // Only who starts the checks uses the other side's password, and this side never does.
            pass: "unused".into(),
        });
        // The library refuses to begin without one, even if it is not going to check it.
        api.set_remote_fingerprint(Fingerprint {
            hash_func: "sha-256".into(),
            bytes: vec![0; 32],
        });
        api.start_dtls(false).ok()?;
        api.start_sctp(false);
        api.create_data_channel(ChannelConfig {
            label: "corneta".into(),
            negotiated: Some(0),
            ..Default::default()
        });
        Some(rtc)
    }

    fn welcome(&mut self, stream: TcpStream, source: SocketAddr) {
        if self.tubes.len() >= MAX_TUBES || !crate::deck::is_private_peer(source.ip()) {
            return;
        }
        let (say, said) = mpsc::channel(QUEUE);
        self.tubes.insert(source, say);
        tokio::spawn(tube(stream, source, self.frames.0.clone(), said));
    }

    fn listen(&mut self, at: usize, message: &[u8]) {
        let call = &mut self.calls[at];
        call.heard = Instant::now();
        if message.len() > MAX_MESSAGE {
            return;
        }
        let Ok(text) = std::str::from_utf8(message) else {
            return;
        };
        let Ok(message) = serde_json::from_str::<Value>(&reveal(text, call.source.ip())) else {
            return;
        };
        match (message["t"].as_str(), &mut call.seat) {
            (Some("hello"), None) if call.hangs_up_at.is_none() => self.hello(at, &message),
            (Some("signal" | "ping"), Some((member, _))) => member.receive(&message),
            (Some("live"), Some(_)) => {
                let live = message["on"] == true;
                self.phone.send_if_modified(|phone| match phone {
                    Some(phone) if phone.live != live => {
                        phone.live = live;
                        true
                    }
                    _ => false,
                });
            }
            _ => {}
        }
    }

    /// The phone proves that it read the code and takes the camera over from any other.
    fn hello(&mut self, at: usize, message: &Value) {
        let said = |key: &str| message[key].as_str().unwrap_or_default();
        if said("id").is_empty() || !self.link.accepts(said("key")) {
            self.calls[at].dismiss("refused");
            return;
        }
        let fallback = crate::i18n::Msg::DeckDefaultDeviceName.now();
        let name = crate::deck::device_name(said("name"), &fallback);
        let (tx, inbox) = mpsc::channel(QUEUE);
        let mut member = Member::new(&self.relay, tx);
        self.calls[at].say(&json!({ "t": "hello", "v": PROTOCOL }).to_string());
        member.join(Seat {
            room: ROOM,
            id: said("id"),
            role: "camera",
            name: &name,
            secret: "",
        });
        self.calls[at].seat = Some((member, inbox));
        for (other, call) in self.calls.iter_mut().enumerate() {
            if other != at && call.seat.is_some() {
                call.dismiss("replaced");
            }
        }
        self.phone.send_replace(Some(Phone { name, live: false }));
    }

    fn pass_to_the_phone(&mut self, text: &str) {
        if let Some(call) = self.calls.iter_mut().find(|call| call.seat.is_some()) {
            let text = reveal(text, facing(call.source.ip()));
            call.say(&text);
        }
    }

    async fn hang_up(&mut self) {
        for call in &mut self.calls {
            let _ = call.rtc.close();
        }
        self.advance().await;
        self.calls.clear();
        self.phone.send_replace(None);
    }
}

/// What the pages in OBS say to the phone, which is at most one.
async fn from_the_room(calls: &mut [Call]) -> String {
    for call in calls {
        if let Some((_, inbox)) = &mut call.seat {
            if let Some(text) = inbox.recv().await {
                return text;
            }
        }
    }
    std::future::pending().await
}

/// Browsers hide the address of a page that has no camera behind a name that only multicast DNS
/// knows, and many routers block it. Both ends talk through here, where their addresses are known.
fn reveal(text: &str, address: IpAddr) -> Cow<'_, str> {
    static HIDDEN: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(r"[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\.local").unwrap()
    });
    HIDDEN.replace_all(text, address.to_string())
}

/// The address this computer has on the phone's network. Nothing is sent to find it out.
fn facing(phone: IpAddr) -> IpAddr {
    let route = || {
        let socket = std::net::UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0))?;
        socket.connect((phone, 9))?;
        socket.local_addr()
    };
    route().map_or(IpAddr::V4(Ipv4Addr::LOCALHOST), |address| address.ip())
}

/// Carries the packets of a TCP connection, each one after its length (RFC 4571).
async fn tube(
    stream: TcpStream,
    source: SocketAddr,
    heard: mpsc::Sender<Frame>,
    mut said: mpsc::Receiver<Vec<u8>>,
) {
    let _ = stream.set_nodelay(true);
    let (mut reader, mut writer) = stream.into_split();
    let listen = async {
        while let Ok(Ok(length)) = tokio::time::timeout(TIME_TO_SAY_HELLO, reader.read_u16()).await
        {
            let mut packet = vec![0; length.into()];
            if packet.len() > MAX_PACKET || reader.read_exact(&mut packet).await.is_err() {
                break;
            }
            if heard.send((source, Some(packet))).await.is_err() {
                break;
            }
        }
    };
    let speak = async {
        while let Some(packet) = said.recv().await {
            let mut frame = (packet.len() as u16).to_be_bytes().to_vec();
            frame.extend(packet);
            if writer.write_all(&frame).await.is_err() {
                break;
            }
        }
    };
    tokio::select! {
        () = listen => {}
        () = speak => {}
    }
    let _ = heard.send((source, None)).await;
}

#[cfg(test)]
mod tests;
