//! Rooms where WebRTC peers find each other. The media goes straight from one to the other; only the
//! messages that set it up pass here. Keep them aligned with src/lib/mesa.ts, assets/studio.html,
//! src/phoneCamera/page.ts and web/lib/camera/.

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::response::Response;
use serde_json::{json, Value};
use tokio::sync::{mpsc, watch};

/// Bound per-peer signaling queues so stalled readers cannot grow memory indefinitely.
pub const QUEUE: usize = 256;
pub const MAX_MESSAGE: usize = 64 * 1024;

/// Connection ownership tokens prevent stale disconnects from removing a reconnected peer.
static NEXT_TOKEN: AtomicU64 = AtomicU64::new(1);

struct Peer {
    role: String,
    name: String,
    tx: mpsc::Sender<String>,
    token: u64,
    /// A client-generated secret permits reclaiming a peer ID; never broadcast it to the room.
    secret: String,
}

#[derive(Default)]
pub struct Relay {
    rooms: Mutex<HashMap<String, HashMap<String, Peer>>>,
}

/// Who a connection is in a room.
pub struct Seat<'a> {
    pub room: &'a str,
    pub id: &'a str,
    pub role: &'a str,
    pub name: &'a str,
    pub secret: &'a str,
}

/// One connection, out of its room as soon as it is dropped.
pub struct Member {
    relay: Arc<Relay>,
    tx: mpsc::Sender<String>,
    token: u64,
    joined: Option<(String, String)>,
}

impl Member {
    pub fn new(relay: &Arc<Relay>, tx: mpsc::Sender<String>) -> Self {
        Self {
            relay: relay.clone(),
            tx,
            token: NEXT_TOKEN.fetch_add(1, Ordering::Relaxed),
            joined: None,
        }
    }

    pub fn receive(&mut self, message: &Value) {
        let said = |key: &str| message.get(key).and_then(Value::as_str).unwrap_or("");
        match said("t") {
            "join" => self.join(Seat {
                room: said("room"),
                id: said("peerId"),
                role: message
                    .get("role")
                    .and_then(Value::as_str)
                    .unwrap_or("control"),
                name: said("name"),
                secret: said("secret"),
            }),
            "signal" => self.signal(said("to"), message.get("data").unwrap_or(&Value::Null)),
            "leave" => self.leave(),
            "ping" => {
                let _ = self.tx.try_send(json!({ "t": "pong" }).to_string());
            }
            _ => {}
        }
    }

    pub fn join(&mut self, seat: Seat) {
        if seat.room.is_empty() || seat.id.is_empty() {
            return;
        }
        // Leave the old seat before locking the rooms, which leaving locks too.
        if let Some((room, id)) = self.joined.take() {
            if (room.as_str(), id.as_str()) != (seat.room, seat.id) {
                self.leave_seat(&room, &id);
            }
        }
        let mut rooms = self.relay.rooms.lock().unwrap();
        let room = rooms.entry(seat.room.to_owned()).or_default();
        // A public peer ID alone must not authorize replacing another member's signaling channel.
        if room
            .get(seat.id)
            .is_some_and(|peer| peer.secret != seat.secret)
        {
            let taken = json!({ "t": "error", "code": "peer-taken" });
            let _ = self.tx.try_send(taken.to_string());
            return;
        }
        let peers: Vec<Value> = room
            .iter()
            .map(|(id, peer)| json!({ "peerId": id, "role": peer.role, "name": peer.name }))
            .collect();
        let welcome = json!({ "t": "welcome", "peers": peers });
        let _ = self.tx.try_send(welcome.to_string());
        let joined = json!({
            "t": "peer-join",
            "peer": { "peerId": seat.id, "role": seat.role, "name": seat.name },
        })
        .to_string();
        for (id, peer) in room.iter() {
            if id != seat.id {
                let _ = peer.tx.try_send(joined.clone());
            }
        }
        room.insert(
            seat.id.to_owned(),
            Peer {
                role: seat.role.to_owned(),
                name: seat.name.to_owned(),
                tx: self.tx.clone(),
                token: self.token,
                secret: seat.secret.to_owned(),
            },
        );
        self.joined = Some((seat.room.to_owned(), seat.id.to_owned()));
    }

    fn signal(&self, to: &str, data: &Value) {
        let Some((room, from)) = &self.joined else {
            return;
        };
        let rooms = self.relay.rooms.lock().unwrap();
        if let Some(peer) = rooms.get(room).and_then(|room| room.get(to)) {
            let signal = json!({ "t": "signal", "from": from, "data": data });
            let _ = peer.tx.try_send(signal.to_string());
        }
    }

    fn leave(&mut self) {
        if let Some((room, id)) = self.joined.take() {
            self.leave_seat(&room, &id);
        }
    }

    /// Removes only the entry still owned by this connection.
    fn leave_seat(&self, name: &str, id: &str) {
        let mut rooms = self.relay.rooms.lock().unwrap();
        let Some(room) = rooms.get_mut(name) else {
            return;
        };
        if room.get(id).map(|peer| peer.token) != Some(self.token) {
            return;
        }
        room.remove(id);
        let left = json!({ "t": "peer-leave", "peerId": id }).to_string();
        for peer in room.values() {
            let _ = peer.tx.try_send(left.clone());
        }
        if room.is_empty() {
            rooms.remove(name);
        }
    }
}

impl Drop for Member {
    fn drop(&mut self) {
        self.leave();
    }
}

/// Keeps a page in the rooms until it goes away or `shutdown` changes.
pub async fn attend(mut socket: WebSocket, relay: Arc<Relay>, mut shutdown: watch::Receiver<bool>) {
    let (tx, mut rx) = mpsc::channel::<String>(QUEUE);
    let mut member = Member::new(&relay, tx);
    loop {
        tokio::select! {
            _ = shutdown.changed() => {
                say_goodbye(socket).await;
                break;
            }
            outbound = rx.recv() => {
                let Some(text) = outbound else { break };
                if socket.send(Message::Text(text.into())).await.is_err() {
                    break;
                }
            }
            inbound = socket.recv() => match inbound {
                Some(Ok(Message::Text(text))) => {
                    if let Ok(message) = serde_json::from_str::<Value>(text.as_str()) {
                        member.receive(&message);
                    }
                }
                Some(Ok(Message::Close(_))) | None | Some(Err(_)) => break,
                Some(Ok(_)) => {}
            },
        }
    }
}

/// A page takes it for a crash when the connection drops before its own goodbye gets here.
async fn say_goodbye(mut socket: WebSocket) {
    let both_said_it = async {
        socket.send(Message::Close(None)).await?;
        while let Some(message) = socket.recv().await {
            message?;
        }
        Ok::<_, axum::Error>(())
    };
    let _ = tokio::time::timeout(Duration::from_secs(1), both_said_it).await;
}

/// The socket of a page, with no more room for a message than any of them needs.
pub fn bounded(ws: WebSocketUpgrade) -> WebSocketUpgrade {
    ws.max_message_size(MAX_MESSAGE).max_frame_size(MAX_MESSAGE)
}

pub fn open(ws: WebSocketUpgrade, relay: Arc<Relay>, shutdown: watch::Receiver<bool>) -> Response {
    bounded(ws).on_upgrade(move |socket| attend(socket, relay, shutdown))
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Guest {
        member: Member,
        inbox: mpsc::Receiver<String>,
    }

    impl Guest {
        fn new(relay: &Arc<Relay>) -> Self {
            let (tx, inbox) = mpsc::channel(QUEUE);
            Self {
                member: Member::new(relay, tx),
                inbox,
            }
        }

        fn join(relay: &Arc<Relay>, id: &str, secret: &str) -> Self {
            let mut guest = Self::new(relay);
            guest.say(json!({
                "t": "join", "room": "r", "peerId": id, "role": "guest",
                "name": id.to_uppercase(), "secret": secret,
            }));
            guest
        }

        fn say(&mut self, message: Value) {
            self.member.receive(&message);
        }

        fn heard(&mut self) -> Vec<Value> {
            std::iter::from_fn(|| self.inbox.try_recv().ok())
                .map(|text| serde_json::from_str(&text).unwrap())
                .collect()
        }
    }

    #[test]
    fn peers_of_a_room_hear_of_each_other_and_exchange_messages() {
        let relay = Arc::default();
        let mut ana = Guest::join(&relay, "ana", "a");
        assert_eq!(ana.heard(), [json!({ "t": "welcome", "peers": [] })]);

        let mut bia = Guest::join(&relay, "bia", "b");
        let seated = json!({ "peerId": "ana", "role": "guest", "name": "ANA" });
        assert_eq!(bia.heard(), [json!({ "t": "welcome", "peers": [seated] })]);
        let arrived = json!({ "peerId": "bia", "role": "guest", "name": "BIA" });
        assert_eq!(
            ana.heard(),
            [json!({ "t": "peer-join", "peer": arrived })],
            "the secret stays here"
        );

        bia.say(json!({ "t": "signal", "to": "ana", "data": { "sdp": 1 } }));
        bia.say(json!({ "t": "signal", "to": "nobody", "data": 2 }));
        bia.say(json!({ "t": "ping" }));
        assert_eq!(
            ana.heard(),
            [json!({ "t": "signal", "from": "bia", "data": { "sdp": 1 } })]
        );
        assert_eq!(bia.heard(), [json!({ "t": "pong" })]);

        drop(bia);
        assert_eq!(ana.heard(), [json!({ "t": "peer-leave", "peerId": "bia" })]);
        drop(ana);
        assert!(relay.rooms.lock().unwrap().is_empty());
    }

    #[test]
    fn a_place_is_only_given_back_to_who_had_it() {
        let relay = Arc::default();
        let mut ana = Guest::join(&relay, "ana", "a");
        let mut thief = Guest::join(&relay, "ana", "other");
        assert_eq!(
            thief.heard(),
            [json!({ "t": "error", "code": "peer-taken" })]
        );
        let mut bia = Guest::join(&relay, "bia", "b");
        ana.heard();

        // Back through a new connection, before the old one was seen to drop.
        let mut back = Guest::join(&relay, "ana", "a");
        drop(ana);
        bia.say(json!({ "t": "signal", "to": "ana", "data": 1 }));
        let heard = back.heard();
        assert_eq!(heard.last().unwrap()["data"], 1, "{heard:?}");
        assert!(
            bia.heard().iter().all(|said| said["t"] != "peer-leave"),
            "the old connection no longer had the place"
        );
    }

    #[test]
    fn nobody_outside_a_room_reaches_it() {
        let relay = Arc::default();
        let mut ana = Guest::join(&relay, "ana", "a");
        ana.heard();
        let mut stray = Guest::new(&relay);
        stray.say(json!({ "t": "signal", "to": "ana", "data": 1 }));
        stray.say(json!({ "t": "join", "room": "", "peerId": "x" }));
        let mut other = Guest::new(&relay);
        other.say(json!({ "t": "join", "room": "elsewhere", "peerId": "y" }));
        other.say(json!({ "t": "signal", "to": "ana", "data": 1 }));
        assert!(ana.heard().is_empty());
    }
}
