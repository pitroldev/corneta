use super::*;
use std::collections::HashMap;
use zbus::{
    message::Header,
    zvariant::{ObjectPath, OwnedObjectPath, OwnedValue, Str, Value},
    Connection,
};

type Fields = HashMap<String, OwnedValue>;
const DESTINATION: &str = "org.freedesktop.portal.Desktop";
const DESKTOP: &str = "/org/freedesktop/portal/desktop";
const INTERFACE: &str = "org.freedesktop.portal.GlobalShortcuts";

#[derive(Clone)]
struct Fixture {
    session: Arc<Mutex<Option<OwnedObjectPath>>>,
}

#[zbus::interface(name = "org.freedesktop.portal.Session")]
impl FixtureSession {
    fn close(&self) {}
}

struct FixtureSession;

fn path_for(kind: &str, header: &Header<'_>, token: &OwnedValue) -> OwnedObjectPath {
    let sender = header.sender().unwrap().as_str();
    let sender = sender.trim_start_matches(':').replace('.', "_");
    let token = token.downcast_ref::<&str>().unwrap();
    OwnedObjectPath::try_from(format!("{DESKTOP}/{kind}/{sender}/{token}")).unwrap()
}

async fn respond(
    connection: &Connection,
    header: &Header<'_>,
    path: &OwnedObjectPath,
    fields: Fields,
) {
    connection
        .emit_signal(
            header.sender().map(|sender| sender.as_str()),
            path.as_ref(),
            "org.freedesktop.portal.Request",
            "Response",
            &(0_u32, fields),
        )
        .await
        .unwrap();
}

#[zbus::interface(name = "org.freedesktop.portal.GlobalShortcuts")]
impl Fixture {
    #[zbus(property)]
    fn version(&self) -> u32 {
        2
    }

    async fn create_session(
        &self,
        options: Fields,
        #[zbus(header)] header: Header<'_>,
        #[zbus(connection)] connection: &Connection,
    ) -> OwnedObjectPath {
        let request = path_for("request", &header, &options["handle_token"]);
        let session = path_for("session", &header, &options["session_handle_token"]);
        connection
            .object_server()
            .at(session.clone(), FixtureSession)
            .await
            .unwrap();
        *self.session.lock().await = Some(session.clone());
        respond(
            connection,
            &header,
            &request,
            HashMap::from([(
                "session_handle".into(),
                OwnedValue::from(Str::from(session.as_str())),
            )]),
        )
        .await;
        request
    }

    async fn bind_shortcuts(
        &self,
        session: OwnedObjectPath,
        shortcuts: Vec<(String, Fields)>,
        _parent_window: String,
        options: Fields,
        #[zbus(header)] header: Header<'_>,
        #[zbus(connection)] connection: &Connection,
    ) -> OwnedObjectPath {
        assert_eq!(self.session.lock().await.as_ref(), Some(&session));
        let rows: Vec<_> = shortcuts
            .into_iter()
            .map(|(id, mut properties)| {
                properties.insert(
                    "trigger_description".into(),
                    Str::from("Ctrl+Alt+F6").into(),
                );
                (id, properties)
            })
            .collect();
        assert_eq!(rows.len(), 3);
        let request = path_for("request", &header, &options["handle_token"]);
        respond(
            connection,
            &header,
            &request,
            HashMap::from([(
                "shortcuts".into(),
                OwnedValue::try_from(Value::from(rows)).unwrap(),
            )]),
        )
        .await;
        request
    }
}

#[tokio::test]
#[ignore = "requires an isolated D-Bus session"]
async fn portal_dispatches_only_actions_from_its_session_and_stops_after_close() {
    assert_eq!(std::env::var("CORNETA_CONTRIBUTOR").as_deref(), Ok("1"));
    let session = Arc::new(Mutex::new(None));
    let bus = zbus::connection::Builder::session()
        .unwrap()
        .name(DESTINATION)
        .unwrap()
        .serve_at(
            DESKTOP,
            Fixture {
                session: session.clone(),
            },
        )
        .unwrap()
        .build()
        .await
        .unwrap();
    let (send, mut receive) = tokio::sync::mpsc::unbounded_channel();
    let active = start(
        move |action| {
            let _ = send.send(action);
        },
        ["Live".into(), "Moment".into(), "BRB".into()],
        false,
    )
    .await
    .unwrap();
    let active_path = session.lock().await.clone().unwrap();
    let other_path = ObjectPath::try_from("/org/freedesktop/portal/desktop/session/other").unwrap();
    async fn activate(bus: &Connection, path: &ObjectPath<'_>, id: &str) {
        bus.emit_signal(
            None::<&str>,
            DESKTOP,
            INTERFACE,
            "Activated",
            &(path, id, 0_u64, Fields::new()),
        )
        .await
        .unwrap();
    }
    activate(&bus, &other_path, "brb").await;
    activate(&bus, &active_path, "unknown").await;
    activate(&bus, &active_path, "mark-moment").await;
    assert_eq!(
        timeout(CONNECT_TIMEOUT, receive.recv()).await.unwrap(),
        Some(Action::MarkMoment),
    );
    active.close().await;
    activate(&bus, &active_path, "brb").await;
    assert_eq!(
        timeout(CONNECT_TIMEOUT, receive.recv()).await.unwrap(),
        None
    );
}
