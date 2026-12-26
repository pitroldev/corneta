use super::*;
use std::collections::{HashMap, HashSet};
use zbus::{
    message::Header,
    zvariant::{ObjectPath, OwnedObjectPath, OwnedValue, Str, Value},
    Connection,
};

type Fields = HashMap<String, OwnedValue>;
const DESTINATION: &str = "org.freedesktop.portal.Desktop";
const DESKTOP: &str = "/org/freedesktop/portal/desktop";
const INTERFACE: &str = "org.freedesktop.portal.GlobalShortcuts";
const APP_ID: &str = "br.com.pitroldev.corneta.contributor";

#[derive(Clone)]
struct Fixture {
    session: Arc<Mutex<Option<OwnedObjectPath>>>,
    registered: Arc<Mutex<HashSet<String>>>,
}

struct FixtureRegistry {
    directory: PathBuf,
    registered: Arc<Mutex<HashSet<String>>>,
}

#[zbus::interface(name = "org.freedesktop.host.portal.Registry")]
impl FixtureRegistry {
    #[zbus(property)]
    fn version(&self) -> u32 {
        1
    }

    async fn register(
        &self,
        app_id: &str,
        _options: Fields,
        #[zbus(header)] header: Header<'_>,
    ) -> Result<(), ashpd::PortalError> {
        assert_eq!(app_id, APP_ID);
        let entry = self
            .directory
            .join(format!("applications/{app_id}.desktop"));
        if !entry.is_file() {
            return Err(ashpd::PortalError::Failed("Desktop entry missing".into()));
        }
        let sender = header.sender().unwrap().to_string();
        assert!(self.registered.lock().await.insert(sender));
        Ok(())
    }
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
        assert!(self
            .registered
            .lock()
            .await
            .contains(header.sender().unwrap().as_str()));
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
        assert_eq!(rows.len(), Action::offered().len());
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
    let registered = Arc::new(Mutex::new(HashSet::new()));
    let data = tempfile::tempdir().unwrap();
    let bus = zbus::connection::Builder::session()
        .unwrap()
        .name(DESTINATION)
        .unwrap()
        .serve_at(
            DESKTOP,
            Fixture {
                session: session.clone(),
                registered: registered.clone(),
            },
        )
        .unwrap()
        .serve_at(
            DESKTOP,
            FixtureRegistry {
                directory: data.path().to_owned(),
                registered,
            },
        )
        .unwrap()
        .build()
        .await
        .unwrap();
    let (send, mut receive) = tokio::sync::mpsc::unbounded_channel();
    let portal = connect(APP_ID.parse().unwrap(), |app_id| {
        write_desktop_entry(
            data.path(),
            app_id,
            "Corneta Contributor",
            Path::new("/tmp/Corneta with spaces.AppImage"),
        )
    })
    .await
    .unwrap();
    let entry = data.path().join(format!("applications/{APP_ID}.desktop"));
    let contents = std::fs::read_to_string(&entry).unwrap();
    assert!(contents.contains("NoDisplay=true\n"));
    assert!(contents.contains("Exec=\"/tmp/Corneta with spaces.AppImage\"\n"));
    write_desktop_entry(data.path(), APP_ID, "Other", Path::new("/usr/bin/other")).unwrap();
    assert_eq!(std::fs::read_to_string(entry).unwrap(), contents);
    let active = start(
        portal,
        move |action| {
            let _ = send.send(action);
        },
        [
            "Live",
            "Moment",
            "BRB",
            "Count up",
            "Count down",
            "Game chat",
            "Corner",
        ]
        .map(Into::into),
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
use std::path::PathBuf;
