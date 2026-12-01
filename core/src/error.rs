use std::fmt;

/// Errors surfaced to Swift. `flat_error` means Swift receives the case plus its message.
#[derive(Debug, thiserror::Error, uniffi::Error)]
#[uniffi(flat_error)]
pub enum SonosError {
    #[error("Network error: {0}")]
    Network(String),
    #[error("{action} failed (UPnP error {code})")]
    Upnp { action: String, code: String },
    #[error("Not found: {0}")]
    NotFound(String),
    #[error("Could not read speaker response: {0}")]
    Parse(String),
    #[error("{0}")]
    Unsupported(String),
}

impl From<reqwest::Error> for SonosError {
    fn from(e: reqwest::Error) -> Self {
        SonosError::Network(e.to_string())
    }
}

impl From<crate::xml::XmlError> for SonosError {
    fn from(e: crate::xml::XmlError) -> Self {
        SonosError::Parse(e.to_string())
    }
}

pub type Result<T> = std::result::Result<T, SonosError>;

pub(crate) fn not_found(what: impl fmt::Display) -> SonosError {
    SonosError::NotFound(what.to_string())
}
