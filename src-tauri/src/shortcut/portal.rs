use ashpd::desktop::{
    global_shortcuts::{GlobalShortcuts, NewShortcut},
    Session,
};
use futures_util::{pin_mut, StreamExt};
use std::sync::Arc;
use std::time::Duration;
use tauri::async_runtime::JoinHandle;
use tokio::sync::Mutex;
use tokio::time::timeout;

use super::{uses_desktop_shortcuts, Action, DesktopResponse, ErrorCode, Operation, ShortcutError};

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
    dispatch: impl Fn(Action) + Send + 'static,
    operation: Operation,
    labels: [String; 3],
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
                *active =
                    Some(start(dispatch, labels, matches!(operation, Operation::Restore)).await?);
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

async fn start(
    dispatch: impl Fn(Action) + Send + 'static,
    labels: [String; 3],
    restore: bool,
) -> Result<ActiveSession, ErrorCode> {
    let portal = timeout(CONNECT_TIMEOUT, GlobalShortcuts::new())
        .await
        .map_err(|_| ErrorCode::Unavailable)?
        .map_err(|_| ErrorCode::Unavailable)?;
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
    labels: [String; 3],
    restore: bool,
) -> Result<JoinHandle<()>, ErrorCode> {
    if restore {
        let request = timeout(
            CONNECT_TIMEOUT,
            portal.list_shortcuts(&session, Default::default()),
        )
        .await
        .map_err(|_| ErrorCode::RegisterFailed)?
        .map_err(|_| ErrorCode::RegisterFailed)?;
        let shortcuts = request.response().map_err(|_| ErrorCode::RegisterFailed)?;
        if !shortcuts
            .shortcuts()
            .iter()
            .any(|item| Action::from_desktop_id(item.id()).is_some())
        {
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
    let actions = Action::ALL
        .map(|action| NewShortcut::new(action.desktop_id(), labels[action.slot()].clone()));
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
