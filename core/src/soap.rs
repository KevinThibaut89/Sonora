//! Minimal UPnP SOAP client for Sonos players (plain HTTP on port 1400).

use std::collections::HashMap;
use std::time::Duration;

use crate::error::{Result, SonosError};
use crate::xml;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Service {
    AVTransport,
    RenderingControl,
    GroupRenderingControl,
    ZoneGroupTopology,
    ContentDirectory,
    Queue,
    MusicServices,
    DeviceProperties,
    SystemProperties,
    AlarmClock,
}

impl Service {
    pub fn urn(self) -> &'static str {
        match self {
            Service::AVTransport => "urn:schemas-upnp-org:service:AVTransport:1",
            Service::RenderingControl => "urn:schemas-upnp-org:service:RenderingControl:1",
            Service::GroupRenderingControl => "urn:schemas-upnp-org:service:GroupRenderingControl:1",
            Service::ZoneGroupTopology => "urn:schemas-upnp-org:service:ZoneGroupTopology:1",
            Service::ContentDirectory => "urn:schemas-upnp-org:service:ContentDirectory:1",
            Service::Queue => "urn:schemas-sonos-com:service:Queue:1",
            Service::MusicServices => "urn:schemas-upnp-org:service:MusicServices:1",
            Service::DeviceProperties => "urn:schemas-upnp-org:service:DeviceProperties:1",
            Service::SystemProperties => "urn:schemas-upnp-org:service:SystemProperties:1",
            Service::AlarmClock => "urn:schemas-upnp-org:service:AlarmClock:1",
        }
    }

    fn base(self) -> &'static str {
        match self {
            Service::AVTransport => "/MediaRenderer/AVTransport",
            Service::RenderingControl => "/MediaRenderer/RenderingControl",
            Service::GroupRenderingControl => "/MediaRenderer/GroupRenderingControl",
            Service::ZoneGroupTopology => "/ZoneGroupTopology",
            Service::ContentDirectory => "/MediaServer/ContentDirectory",
            Service::Queue => "/MediaRenderer/Queue",
            Service::MusicServices => "/MusicServices",
            Service::DeviceProperties => "/DeviceProperties",
            Service::SystemProperties => "/SystemProperties",
            Service::AlarmClock => "/AlarmClock",
        }
    }

    pub fn control_path(self) -> String {
        format!("{}/Control", self.base())
    }

    pub fn event_path(self) -> String {
        format!("{}/Event", self.base())
    }

    /// Short key used in event callback URLs.
    pub fn key(self) -> &'static str {
        match self {
            Service::AVTransport => "avt",
            Service::RenderingControl => "rc",
            Service::GroupRenderingControl => "grc",
            Service::ZoneGroupTopology => "zgt",
            Service::ContentDirectory => "cd",
            Service::Queue => "queue",
            Service::MusicServices => "ms",
            Service::DeviceProperties => "dp",
            Service::SystemProperties => "sp",
            Service::AlarmClock => "alarm",
        }
    }

    pub fn from_key(key: &str) -> Option<Service> {
        Some(match key {
            "avt" => Service::AVTransport,
            "rc" => Service::RenderingControl,
            "grc" => Service::GroupRenderingControl,
            "zgt" => Service::ZoneGroupTopology,
            "cd" => Service::ContentDirectory,
            "queue" => Service::Queue,
            _ => return None,
        })
    }
}

/// Response arguments of a SOAP action, keyed by argument name.
#[derive(Debug, Default, Clone)]
pub struct Args(pub HashMap<String, String>);

impl Args {
    pub fn get(&self, key: &str) -> &str {
        self.0.get(key).map(String::as_str).unwrap_or("")
    }
}

#[derive(Clone)]
pub struct Soap {
    pub(crate) http: reqwest::Client,
}

impl Default for Soap {
    fn default() -> Self {
        Self::new()
    }
}

impl Soap {
    pub fn new() -> Self {
        let http = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(3))
            .timeout(Duration::from_secs(8))
            .pool_idle_timeout(Duration::from_secs(60))
            .pool_max_idle_per_host(4)
            .tcp_nodelay(true)
            .build()
            .expect("http client");
        Soap { http }
    }

    pub fn envelope(svc: Service, action: &str, args: &[(&str, &str)]) -> String {
        let mut body = String::with_capacity(512);
        body.push_str(r#"<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body>"#);
        body.push_str(&format!("<u:{action} xmlns:u=\"{}\">", svc.urn()));
        for (k, v) in args {
            body.push_str(&format!("<{k}>{}</{k}>", xml::escape(v)));
        }
        body.push_str(&format!("</u:{action}></s:Body></s:Envelope>"));
        body
    }

    pub async fn call(&self, ip: &str, svc: Service, action: &str, args: &[(&str, &str)]) -> Result<Args> {
        let url = format!("http://{ip}:1400{}", svc.control_path());
        let resp = self
            .http
            .post(url)
            .header("Content-Type", "text/xml; charset=\"utf-8\"")
            .header("SOAPACTION", format!("\"{}#{action}\"", svc.urn()))
            .body(Self::envelope(svc, action, args))
            .send()
            .await?;
        let status = resp.status();
        let text = resp.text().await?;
        parse_response(action, status.is_success(), &text)
    }
}

pub fn parse_response(action: &str, ok: bool, text: &str) -> Result<Args> {
    let doc = xml::parse(text)?;
    if !ok || doc.find("Fault").is_some() {
        let code = doc
            .find("errorCode")
            .map(|e| e.text.trim().to_string())
            .unwrap_or_else(|| "unknown".into());
        return Err(SonosError::Upnp { action: action.into(), code });
    }
    let mut map = HashMap::new();
    if let Some(resp) = doc.child("Body").and_then(|b| b.children.first()) {
        for c in &resp.children {
            map.insert(c.local_name().to_string(), c.text.clone());
        }
    }
    Ok(Args(map))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn envelope_escapes_args() {
        let e = Soap::envelope(Service::AVTransport, "SetAVTransportURI", &[("CurrentURIMetaData", "<DIDL a=\"1\">")]);
        assert!(e.contains("<CurrentURIMetaData>&lt;DIDL a=&quot;1&quot;&gt;</CurrentURIMetaData>"));
        assert!(e.contains("xmlns:u=\"urn:schemas-upnp-org:service:AVTransport:1\""));
    }

    #[test]
    fn parses_fault() {
        let t = r#"<s:Envelope xmlns:s="x"><s:Body><s:Fault><detail><UPnPError><errorCode>701</errorCode></UPnPError></detail></s:Fault></s:Body></s:Envelope>"#;
        match parse_response("Play", false, t) {
            Err(SonosError::Upnp { code, .. }) => assert_eq!(code, "701"),
            other => panic!("unexpected {other:?}"),
        }
    }

    #[test]
    fn parses_zone_group_state_fixture() {
        let t = include_str!("../tests/fixtures/zone_group_state_response.xml");
        let args = parse_response("GetZoneGroupState", true, t).unwrap();
        assert!(args.get("ZoneGroupState").contains("<ZoneGroups>"));
    }
}
