use ashpd::{
    desktop::{
        global_shortcuts::{GlobalShortcuts, NewShortcut},
        Session,
    },
    register_host_app_with_connection, AppID,
};
use futures_util::{pin_mut, StreamExt};
use std::io::Write;
use std::path::Path;
use std::sync::Arc;
use std::time::Duration;
use tauri::async_runtime::JoinHandle;
use tauri::{AppHandle, Manager};
use tokio::sync::Mutex;
use tokio::time::timeout;
use zbus::Connection;

use super::{
    dispatch, uses_desktop_shortcuts, Action, DesktopResponse, ErrorCode, Operation, ShortcutError,
    ACTIONS,
};

const CONNECT_TIMEOUT: Duration = Duration::from_secs(8);
const SETUP_TIMEOUT: Duration = Duration::from_secs(120);

struct ActiveSession {
    portal: GlobalShortcuts,
    session: Arc<Session<GlobalShortcuts>>,
    listener: JoinHandle<()>,
}

impl ActiveSession {
    async fn close(self) {
        self.listener.abort();
        let _ = timeout(CONNECT_TIMEOUT, self.session.close()).await;
    }
}

static ACTIVE: Mutex<Option<ActiveSession>> = Mutex::const_new(None);

pub async fn manage_desktop_shortcuts(
    app: AppHandle,
    operation: Operation,
    labels: [String; ACTIONS],
) -> Result<DesktopResponse, ShortcutError> {
    if !uses_desktop_shortcuts() {
        return Err(ErrorCode::Unavailable.into());
    }
    let mut active = ACTIVE.lock().await;
    if let Some(ended) = active.take_if(|session| session.listener.inner().is_finished()) {
        ended.close().await;
    }
    match operation {
        Operation::Status => {}
        Operation::Enable | Operation::Restore => {
            if active.is_none() {
                let app_id = app
                    .config()
                    .identifier
                    .parse()
                    .map_err(|_| ErrorCode::Unavailable)?;
                let portal = connect(app_id, |id| install_desktop_entry(&app, id)).await?;
                *active = Some(
                    start(
                        portal,
                        move |action| dispatch(&app, action),
                        labels,
                        matches!(operation, Operation::Restore),
                    )
                    .await?,
                );
            }
        }
        Operation::Configure => {
            let current = active.as_ref().ok_or(ErrorCode::Unavailable)?;
            timeout(
                CONNECT_TIMEOUT,
                current
                    .portal
                    .configure_shortcuts(&current.session, None, Default::default()),
            )
            .await
            .map_err(|_| ErrorCode::RegisterFailed)?
            .map_err(|_| ErrorCode::RegisterFailed)?;
        }
        Operation::Disable => {
            if let Some(current) = active.take() {
                current.close().await;
            }
        }
    }
    Ok(DesktopResponse {
        active: active.is_some(),
        can_configure: active
            .as_ref()
            .is_some_and(|current| current.portal.version() >= 2),
    })
}

async fn connect(
    app_id: AppID,
    create_entry: impl FnOnce(&AppID) -> std::io::Result<()>,
) -> Result<GlobalShortcuts, ErrorCode> {
    timeout(CONNECT_TIMEOUT, async {
        let mut connection = Connection::session().await.map_err(ashpd::Error::from)?;
        let registration =
            register_host_app_with_connection(connection.clone(), app_id.clone()).await;
        if let Err(error) = registration {
            let rejected = matches!(&error, ashpd::Error::Portal(ashpd::PortalError::Failed(_)))
                || matches!(
                    &error,
                    ashpd::Error::Zbus(zbus::Error::MethodError(name, _, _))
                        if name.as_str() == "org.freedesktop.portal.Error.Failed"
                );
            if rejected {
                create_entry(&app_id)?;
                connection = Connection::session().await.map_err(ashpd::Error::from)?;
                register_host_app_with_connection(connection.clone(), app_id).await?;
            }
            // Older portals can bind shortcuts without a host Registry interface.
        }
        GlobalShortcuts::with_connection(connection).await
    })
    .await
    .map_err(|_| ErrorCode::Unavailable)?
    .map_err(|error| {
        log::debug!("Could not connect to the desktop shortcut portal: {error}");
        ErrorCode::Unavailable
    })
}

fn install_desktop_entry(app: &AppHandle, id: &AppID) -> std::io::Result<()> {
    let data_dir = app.path().data_dir().map_err(std::io::Error::other)?;
    let executable = crate::linux_desktop::executable(app)?;
    write_desktop_entry(&data_dir, id, &app.package_info().name, &executable)
}

fn write_desktop_entry(
    data_dir: &Path,
    app_id: &str,
    name: &str,
    executable: &Path,
) -> std::io::Result<()> {
    let directory = data_dir.join("applications");
    let entry = directory.join(format!("{app_id}.desktop"));
    if entry.try_exists()? {
        return Ok(());
    }
    let quoted = crate::linux_desktop::quoted_exec(executable)?;
    std::fs::create_dir_all(&directory)?;
    let mut pending = tempfile::NamedTempFile::new_in(&directory)?;
    write!(
        pending,
        "[Desktop Entry]\nType=Application\nName={name}\nIcon=corneta\nNoDisplay=true\nExec={quoted}\n"
    )?;
    match pending.persist_noclobber(entry) {
        Ok(_) => Ok(()),
        Err(error) if error.error.kind() == std::io::ErrorKind::AlreadyExists => Ok(()),
        Err(error) => Err(error.error),
    }
}

async fn start(
    portal: GlobalShortcuts,
    dispatch: impl Fn(Action) + Send + 'static,
    labels: [String; ACTIONS],
    restore: bool,
) -> Result<ActiveSession, ErrorCode> {
    let session = timeout(CONNECT_TIMEOUT, portal.create_session(Default::default()))
        .await
        .map_err(|_| ErrorCode::Unavailable)?
        .map_err(|_| ErrorCode::Unavailable)?;
    let session = Arc::new(session);
    let result = bind(&portal, Arc::clone(&session), dispatch, labels, restore).await;
    match result {
        Ok(listener) => Ok(ActiveSession {
            portal,
            session,
            listener,
        }),
        Err(error) => {
            let _ = timeout(CONNECT_TIMEOUT, session.close()).await;
            Err(error)
        }
    }
}

async fn bind(
    portal: &GlobalShortcuts,
    session: Arc<Session<GlobalShortcuts>>,
    dispatch: impl Fn(Action) + Send + 'static,
    labels: [String; ACTIONS],
    restore: bool,
) -> Result<JoinHandle<()>, ErrorCode> {
    let mut wanted = Action::ALL.to_vec();
    if restore {
        let request = timeout(
            CONNECT_TIMEOUT,
            portal.list_shortcuts(&session, Default::default()),
        )
        .await
        .map_err(|_| ErrorCode::RegisterFailed)?
        .map_err(|_| ErrorCode::RegisterFailed)?;
        let shortcuts = request.response().map_err(|_| ErrorCode::RegisterFailed)?;
        // Binding one the desktop never granted would open its dialog while Corneta starts.
        wanted.retain(|action| {
            let granted = shortcuts.shortcuts();
            granted.iter().any(|item| item.id() == action.desktop_id())
        });
        if wanted.is_empty() {
            return Err(ErrorCode::RegisterFailed);
        }
    }
    let path = serde_json::to_value(&*session).map_err(|_| ErrorCode::RegisterFailed)?;
    let serde_json::Value::String(path) = path else {
        return Err(ErrorCode::RegisterFailed);
    };
    let activated = timeout(CONNECT_TIMEOUT, portal.receive_activated())
        .await
        .map_err(|_| ErrorCode::RegisterFailed)?
        .map_err(|_| ErrorCode::RegisterFailed)?;
    let actions: Vec<_> = wanted
        .into_iter()
        .map(|action| NewShortcut::new(action.desktop_id(), labels[action.slot()].clone()))
        .collect();
    let request = timeout(
        if restore {
            CONNECT_TIMEOUT
        } else {
            SETUP_TIMEOUT
        },
        portal.bind_shortcuts(&session, &actions, None, Default::default()),
    )
    .await
    .map_err(|_| ErrorCode::RegisterFailed)?
    .map_err(|_| ErrorCode::RegisterFailed)?;
    let granted = request.response().map_err(|_| ErrorCode::RegisterFailed)?;
    if granted.shortcuts().is_empty() {
        return Err(ErrorCode::RegisterFailed);
    }
    Ok(tauri::async_runtime::spawn(async move {
        let Ok(closed) = session.receive_closed().await else {
            return;
        };
        pin_mut!(activated, closed);
        loop {
            tokio::select! {
                _ = closed.next() => break,
                event = activated.next() => {
                    let Some(event) = event else { break };
                    if event.session_handle().as_str() != path {
                        continue;
                    }
                    if let Some(action) = Action::from_desktop_id(event.shortcut_id()) {
                        dispatch(action);
                    }
                }
            }
        }
    }))
}

#[cfg(test)]
mod tests;
