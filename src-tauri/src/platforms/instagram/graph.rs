//! Graph API calls of a signed-in Instagram account.
//! https://developers.facebook.com/documentation/instagram-platform/live-api/reference

use serde_json::Value;
use std::time::Duration;

use super::broadcast::{Created, Reading, Remote, State};
use crate::http_client as ureq;
use crate::i18n::Msg;

const GRAPH: &str = "https://graph.facebook.com/v27.0";
const TIMEOUT: Duration = Duration::from_secs(12);
/// Signing out already happened on this computer; the user should not wait long for Meta.
const REVOKE_TIMEOUT: Duration = Duration::from_secs(5);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum GraphError {
    /// Nothing usable came back.
    Unreachable,
    SignIn,
    Permission,
    NotEligible,
    NotFound,
    RateLimited,
    Refused(u16),
    /// The live this was for is over.
    Cancelled,
}

impl GraphError {
    /// Asking again gets the same answer until the user changes something.
    pub(super) fn needs_the_user(self) -> bool {
        matches!(self, Self::SignIn | Self::Permission | Self::NotEligible)
    }

    pub(super) fn message(self) -> String {
        match self {
            Self::Unreachable | Self::Cancelled => Msg::InstagramUnreachable.now(),
            Self::SignIn => Msg::InstagramSignInAgain.now(),
            Self::Permission => Msg::InstagramPermissionMissing.now(),
            Self::NotEligible => Msg::InstagramNotEligible.now(),
            Self::RateLimited => Msg::InstagramRateLimited.now(),
            Self::NotFound => Msg::InstagramRefused { status: 404 }.now(),
            Self::Refused(status) => Msg::InstagramRefused { status }.now(),
        }
    }
}

/// Code 10 covers both a missing permission and an account that may not go live; only the text
/// tells them apart.
fn parse_error(status: u16, body: &Value) -> GraphError {
    let error = &body["error"];
    let message = error["message"].as_str().unwrap_or_default();
    match (error["code"].as_u64(), error["error_subcode"].as_u64()) {
        (Some(102 | 190), _) => GraphError::SignIn,
        (Some(10), _) if message.contains("eligibility") => GraphError::NotEligible,
        (Some(10 | 200..=299), _) => GraphError::Permission,
        (Some(100), Some(33)) => GraphError::NotFound,
        (Some(4 | 17 | 32 | 613), _) => GraphError::RateLimited,
        _ if status == 429 => GraphError::RateLimited,
        _ if status >= 500 => GraphError::Unreachable,
        _ => GraphError::Refused(status),
    }
}

fn answer(result: Result<ureq::Response, ureq::Error>) -> Result<Value, GraphError> {
    let parse = |response: ureq::Response| {
        serde_json::from_str::<Value>(&response.into_string().unwrap_or_default()).ok()
    };
    match result {
        Ok(response) => parse(response).ok_or(GraphError::Unreachable),
        Err(ureq::Error::Status(status, response)) => Err(parse_error(
            status,
            &parse(*response).unwrap_or(Value::Null),
        )),
        Err(_) => Err(GraphError::Unreachable),
    }
}

/// An Instagram account that a Facebook Page of the signed-in person is linked to.
#[derive(Clone, Debug, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub(super) struct Account {
    pub(super) id: String,
    pub(super) username: String,
}

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
}

fn parse_accounts(pages: &Value) -> Option<Vec<Account>> {
    let mut accounts: Vec<Account> = Vec::new();
    for page in pages["data"].as_array()? {
        let account = &page["instagram_business_account"];
        let (Some(id), Some(username)) = (account["id"].as_str(), account["username"].as_str())
        else {
            continue;
        };
        if valid_id(id) && accounts.iter().all(|other| other.id != id) {
            accounts.push(Account {
                id: id.into(),
                username: username.into(),
            });
        }
    }
    Some(accounts)
}

fn parse_created(value: &Value) -> Option<Created> {
    let text = |field: &str| {
        value[field]
            .as_str()
            .map(str::trim)
            .filter(|text| !text.is_empty())
            .map(str::to_owned)
    };
    Some(Created {
        id: text("id").filter(|id| valid_id(id))?,
        url: text("ingest_url").filter(|url| url.starts_with("rtmps://"))?,
        key: text("ingest_key")?,
    })
}

fn parse_reading(value: &Value) -> Option<Reading> {
    let state = match value["live_status"].as_str()? {
        "PREVIEW" => State::Preview,
        "STARTED" => State::Started,
        "INTERRUPTED" => State::Interrupted,
        "STOPPED" | "EXPIRED" => State::Over,
        _ => return None,
    };
    Some(Reading {
        state,
        ready: value["ingest_is_ready_to_start"] == true,
    })
}

pub(super) struct Graph {
    authorization: String,
}

impl Graph {
    pub(super) fn new(token: &str) -> Self {
        Self {
            authorization: format!("Bearer {token}"),
        }
    }

    fn get(&self, path: &str) -> Result<Value, GraphError> {
        answer(
            ureq::get(format!("{GRAPH}/{path}"))
                .set("Authorization", &self.authorization)
                .timeout(TIMEOUT)
                .call(),
        )
    }

    fn post(&self, path: &str, form: &[(&str, &str)]) -> Result<Value, GraphError> {
        answer(
            ureq::post(format!("{GRAPH}/{path}"))
                .set("Authorization", &self.authorization)
                .timeout(TIMEOUT)
                .send_form(form),
        )
    }

    pub(super) fn accounts(&self) -> Result<Vec<Account>, GraphError> {
        let pages = self
            .get("me/accounts?fields=name,instagram_business_account%7Bid,username%7D&limit=100")?;
        parse_accounts(&pages).ok_or(GraphError::Unreachable)
    }

    /// Takes back every permission, so the next sign-in asks for the accounts again.
    pub(super) fn revoke(&self) -> Result<(), GraphError> {
        answer(
            ureq::delete(format!("{GRAPH}/me/permissions"))
                .set("Authorization", &self.authorization)
                .timeout(REVOKE_TIMEOUT)
                .call(),
        )
        .map(drop)
    }
}

impl Remote for Graph {
    fn create(&self, account: &str, title: &str) -> Result<Created, GraphError> {
        let title = [("title", title)];
        let form = if title[0].1.is_empty() {
            &[]
        } else {
            &title[..]
        };
        let created = self.post(&format!("{account}/live_media"), form)?;
        parse_created(&created).ok_or(GraphError::Unreachable)
    }

    fn read(&self, id: &str) -> Result<Reading, GraphError> {
        let fields = "live_status,ingest_is_ready_to_start";
        let reading = self.get(&format!("{id}?fields={fields}"))?;
        parse_reading(&reading).ok_or(GraphError::Unreachable)
    }

    fn start(&self, id: &str) -> Result<(), GraphError> {
        self.post(id, &[("status", "started")]).map(drop)
    }

    fn end(&self, id: &str) -> Result<(), GraphError> {
        self.post(id, &[("status", "ended")]).map(drop)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn refused(status: u16, code: u64, subcode: Option<u64>, message: &str) -> GraphError {
        parse_error(
            status,
            &json!({ "error": {
                "message": message, "type": "OAuthException", "code": code, "error_subcode": subcode
            }}),
        )
    }

    #[test]
    fn errors_tell_what_the_user_can_do() {
        let eligibility = "(#10) Instagram account 1 cannot go live because it does not meet Live eligibility requirements.";
        assert_eq!(refused(400, 10, None, eligibility), GraphError::NotEligible);
        assert_eq!(
            refused(400, 10, None, "(#10) Authorization Error"),
            GraphError::Permission
        );
        assert_eq!(refused(400, 190, Some(463), ""), GraphError::SignIn);
        assert_eq!(refused(400, 100, Some(33), ""), GraphError::NotFound);
        assert_eq!(refused(403, 4, None, ""), GraphError::RateLimited);
        assert_eq!(refused(400, 100, None, ""), GraphError::Refused(400));
        assert_eq!(parse_error(502, &Value::Null), GraphError::Unreachable);
        assert_eq!(parse_error(429, &Value::Null), GraphError::RateLimited);

        assert!(GraphError::NotEligible.needs_the_user());
        assert!(!GraphError::Unreachable.needs_the_user());
    }

    #[test]
    fn accounts_come_from_the_pages_that_have_one() {
        let linked = |id: &str, name: &str| json!({ "id": id, "username": name });
        let pages = json!({ "data": [
            { "name": "No Instagram", "id": "1" },
            { "name": "Linked", "id": "2", "instagram_business_account": linked("178", "canal") },
            { "name": "Same account", "id": "3", "instagram_business_account": linked("178", "canal") },
            { "name": "Broken", "id": "4", "instagram_business_account": linked("1/../me", "x") },
            { "name": "Other", "id": "5", "instagram_business_account": linked("179", "outro") }
        ]});
        let names: Vec<_> = parse_accounts(&pages)
            .unwrap()
            .into_iter()
            .map(|account| account.username)
            .collect();
        assert_eq!(names, ["canal", "outro"]);
        assert_eq!(parse_accounts(&json!({ "data": [] })), Some(Vec::new()));
        assert_eq!(parse_accounts(&json!({})), None);
    }

    #[test]
    fn a_new_broadcast_needs_an_id_a_server_and_a_key() {
        let whole = json!({
            "id": "17900000000000000",
            "status": "preview",
            "ingest_url": "rtmps://live-upload.instagram.com:443/rtmp/",
            "ingest_key": "synthetic?s_bl=1"
        });
        let created = parse_created(&whole).unwrap();
        assert_eq!(created.url, "rtmps://live-upload.instagram.com:443/rtmp/");
        assert_eq!(created.key, "synthetic?s_bl=1");
        for (field, value) in [
            ("id", json!("../me")),
            (
                "ingest_url",
                json!("rtmp://live-upload.instagram.com/rtmp/"),
            ),
            ("ingest_key", json!(" ")),
        ] {
            let mut broken = whole.clone();
            broken[field] = value;
            assert!(parse_created(&broken).is_none(), "{field}");
        }
    }

    #[test]
    fn readings_follow_the_documented_states() {
        let read = |status: &str, ready: bool| {
            parse_reading(&json!({ "live_status": status, "ingest_is_ready_to_start": ready }))
                .map(|reading| (reading.state, reading.ready))
        };
        assert_eq!(read("PREVIEW", true), Some((State::Preview, true)));
        assert_eq!(read("STARTED", false), Some((State::Started, false)));
        assert_eq!(
            read("INTERRUPTED", false),
            Some((State::Interrupted, false))
        );
        assert_eq!(read("STOPPED", false), Some((State::Over, false)));
        assert_eq!(read("EXPIRED", false), Some((State::Over, false)));
        assert_eq!(read("SOMETHING_NEW", false), None);
        // Fields Meta never wrote are absent rather than false.
        let bare = parse_reading(&json!({ "live_status": "PREVIEW" })).unwrap();
        assert!(!bare.ready);
    }
}
