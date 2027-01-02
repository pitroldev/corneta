//! The link inside the QR: what a phone needs to find this computer on the local network and to prove
//! that it read the code. All of it goes after the `#`, which browsers never send to a site.
//!
//! Phones keep their link for months, so web/lib/camera/link.ts has to read every version made here.

use std::net::Ipv4Addr;

use base64::engine::general_purpose::URL_SAFE_NO_PAD as BASE64;
use base64::Engine;
use sha2::{Digest, Sha256};
use str0m::config::DtlsCert;
use str0m::IceCreds;

use crate::i18n::Locale;

const SITE: &str = "https://www.corneta.live";
const VERSION: u8 = 1;
/// A computer with virtual networks has several addresses and the phone tries them all at once.
pub const MAX_ADDRESSES: usize = 4;
/// What this computer is called while the connection is made. The password is what protects it.
const ICE_NAME: &str = "corneta";

#[derive(Clone)]
pub struct Link {
    /// The phone recognizes this computer by it.
    pub cert: DtlsCert,
    secret: [u8; 16],
}

impl Link {
    pub fn new() -> Result<Self, String> {
        let provider = str0m::crypto::from_feature_flags();
        let cert = provider.dtls_provider.generate_certificate();
        let mut secret = [0; 16];
        getrandom::fill(&mut secret).map_err(|error| error.to_string())?;
        Ok(Self {
            cert: cert.ok_or("no certificate")?,
            secret,
        })
    }

    /// One line for the system vault.
    pub fn to_vault(&self) -> String {
        let parts =
            [&self.cert.certificate, &self.cert.private_key].map(|part| BASE64.encode(part));
        format!("1.{}.{}.{}", parts[0], parts[1], self.key())
    }

    pub fn from_vault(stored: &str) -> Option<Self> {
        let mut parts = stored.split('.');
        if parts.next()? != "1" {
            return None;
        }
        let mut next = || BASE64.decode(parts.next()?).ok();
        Some(Self {
            cert: DtlsCert {
                certificate: next()?,
                private_key: next()?,
            },
            secret: next()?.try_into().ok()?,
        })
    }

    /// What the phone sends through the encrypted connection to show that it read the code.
    pub fn key(&self) -> String {
        BASE64.encode(self.secret)
    }

    /// Takes the same time whatever part of the key is wrong.
    pub fn accepts(&self, key: &str) -> bool {
        let given = Sha256::digest(key);
        let expected = Sha256::digest(self.key());
        given
            .iter()
            .zip(expected)
            .fold(0, |all, (a, b)| all | (a ^ b))
            == 0
    }

    pub fn ice(&self) -> IceCreds {
        IceCreds {
            ufrag: ICE_NAME.into(),
            pass: self
                .secret
                .iter()
                .map(|byte| format!("{byte:02x}"))
                .collect(),
        }
    }

    pub fn url(&self, locale: Locale, addresses: &[Ipv4Addr], port: u16) -> String {
        let page = match locale {
            Locale::PtBr => "/camera",
            Locale::En => "/en/camera",
            Locale::Es => "/es/camera",
        };
        format!("{SITE}{page}#{}", self.payload(addresses, port))
    }

    fn payload(&self, addresses: &[Ipv4Addr], port: u16) -> String {
        let addresses = &addresses[..addresses.len().min(MAX_ADDRESSES)];
        let mut bytes = vec![VERSION, addresses.len() as u8];
        bytes.extend(addresses.iter().flat_map(Ipv4Addr::octets));
        bytes.extend(port.to_be_bytes());
        bytes.extend(Sha256::digest(&self.cert.certificate));
        bytes.extend(self.secret);
        BASE64.encode(bytes)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The same link is in web/lib/camera/link.test.ts.
    #[test]
    fn the_link_is_the_one_the_page_reads() {
        let link = Link {
            cert: DtlsCert {
                certificate: b"certificate".to_vec(),
                private_key: Vec::new(),
            },
            secret: std::array::from_fn(|at| at as u8),
        };
        let addresses = [Ipv4Addr::new(192, 168, 0, 12), Ipv4Addr::new(10, 0, 0, 5)];
        let fragment =
            "AQLAqAAMCgAABRzlA9Zt0Ig1wco_EozOrNHzGslBYwlrIPRFroQoW8CDLXIAAQIDBAUGBwgJCgsMDQ4P";
        assert_eq!(
            link.url(Locale::PtBr, &addresses, 7397),
            format!("https://www.corneta.live/camera#{fragment}")
        );
        assert_eq!(
            link.url(Locale::En, &addresses, 7397),
            format!("https://www.corneta.live/en/camera#{fragment}")
        );
        assert_eq!(link.ice().pass, "000102030405060708090a0b0c0d0e0f");
        assert_eq!(link.key(), "AAECAwQFBgcICQoLDA0ODw");
    }

    #[test]
    fn a_link_comes_back_from_the_vault_as_it_was() {
        let link = Link::new().unwrap();
        let stored = link.to_vault();
        // Windows Credential Manager takes 2560 bytes, two for each of these letters.
        assert!(stored.len() < 1280, "{}", stored.len());
        let back = Link::from_vault(&stored).unwrap();
        let home = [Ipv4Addr::new(192, 168, 0, 12)];
        let url = |link: &Link| link.url(Locale::En, &home, 7397);
        assert_eq!(url(&back), url(&link));
        assert_eq!(back.cert.private_key, link.cert.private_key);
        for broken in ["", "1", "1.a.b", "2.a.b.c", "1.YQ.YQ.YQ"] {
            assert!(Link::from_vault(broken).is_none(), "{broken}");
        }
    }

    #[test]
    fn only_the_key_of_the_code_is_accepted() {
        let link = Link::new().unwrap();
        assert!(link.accepts(&link.key()));
        assert!(!link.accepts(&Link::new().unwrap().key()));
        assert!(!link.accepts(""));
    }

    #[test]
    fn the_code_carries_few_addresses() {
        let link = Link::new().unwrap();
        let many = [Ipv4Addr::new(10, 0, 0, 1); 9];
        assert_eq!(
            link.payload(&many, 7397),
            link.payload(&many[..MAX_ADDRESSES], 7397)
        );
    }
}
