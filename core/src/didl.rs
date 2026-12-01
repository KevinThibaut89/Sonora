//! DIDL-Lite metadata: tracks, favorites, playlists and queue entries.

use crate::xml::{self, Element};

#[derive(Debug, Clone, Default, PartialEq)]
pub struct DidlItem {
    pub id: String,
    pub parent_id: String,
    pub is_container: bool,
    pub title: String,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub album_art: Option<String>,
    pub class: String,
    pub uri: Option<String>,
    /// Inner metadata for favorites (`r:resMD`), already unescaped into raw DIDL XML.
    pub res_md: Option<String>,
    pub stream_content: Option<String>,
    pub radio_show: Option<String>,
    pub description: Option<String>,
    pub duration_secs: Option<u32>,
}

pub fn parse_hms(s: &str) -> Option<u32> {
    let s = s.trim();
    if s.is_empty() || s.starts_with("NOT_IMPLEMENTED") {
        return None;
    }
    let s = s.split('.').next().unwrap_or(s);
    let mut total = 0u32;
    for part in s.split(':') {
        total = total.checked_mul(60)?.checked_add(part.parse::<u32>().ok()?)?;
    }
    Some(total)
}

pub fn format_hms(secs: u32) -> String {
    format!("{}:{:02}:{:02}", secs / 3600, (secs / 60) % 60, secs % 60)
}

fn item_from(el: &Element) -> DidlItem {
    let res = el.child("res");
    DidlItem {
        id: el.attr("id").unwrap_or_default().to_string(),
        parent_id: el.attr("parentID").unwrap_or_default().to_string(),
        is_container: el.local_name() == "container",
        title: el.child_text("title").unwrap_or_default().to_string(),
        artist: el
            .child_text("creator")
            .or_else(|| el.child_text("artist"))
            .or_else(|| el.child_text("albumArtist"))
            .map(str::to_string),
        album: el.child_text("album").map(str::to_string),
        album_art: el.child_text("albumArtURI").map(str::to_string),
        class: el.child_text("class").unwrap_or_default().to_string(),
        uri: res.map(|r| r.text.trim().to_string()).filter(|s| !s.is_empty()),
        res_md: el.child_text("resMD").map(str::to_string),
        stream_content: el.child_text("streamContent").map(str::to_string),
        radio_show: el.child_text("radioShowMd").map(str::to_string),
        description: el.child_text("description").map(str::to_string),
        duration_secs: res.and_then(|r| r.attr("duration")).and_then(parse_hms),
    }
}

/// Parses a DIDL-Lite document into its items and containers. Invalid or empty
/// metadata (Sonos often sends "NOT_IMPLEMENTED" or "") yields an empty list.
pub fn parse_didl(s: &str) -> Vec<DidlItem> {
    let s = s.trim();
    if !s.starts_with('<') {
        return Vec::new();
    }
    match xml::parse(s) {
        Ok(doc) => doc
            .children
            .iter()
            .filter(|c| matches!(c.local_name(), "item" | "container"))
            .map(item_from)
            .collect(),
        Err(_) => Vec::new(),
    }
}

pub fn parse_first(s: &str) -> Option<DidlItem> {
    parse_didl(s).into_iter().next()
}

/// Album art URIs from speakers are often relative (`/getaa?...`): make them absolute.
pub fn absolute_art(art: Option<&str>, ip: &str) -> Option<String> {
    let a = art?.trim();
    if a.is_empty() {
        None
    } else if a.starts_with("http://") || a.starts_with("https://") {
        Some(a.to_string())
    } else if a.starts_with('/') {
        Some(format!("http://{ip}:1400{a}"))
    } else {
        Some(format!("http://{ip}:1400/{a}"))
    }
}

const DIDL_OPEN: &str = r#"<DIDL-Lite xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/" xmlns:r="urn:schemas-rinconnetworks-com:metadata-1-0/" xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/">"#;

/// Minimal metadata for a Sonos playlist (saved queue) when enqueuing it.
pub fn playlist_metadata(item: &DidlItem) -> String {
    format!(
        "{DIDL_OPEN}<item id=\"{}\" parentID=\"{}\" restricted=\"true\"><dc:title>{}</dc:title><upnp:class>object.container.playlistContainer</upnp:class><desc id=\"cdudn\" nameSpace=\"urn:schemas-rinconnetworks-com:metadata-1-0/\">RINCON_AssociatedZPUDN</desc></item></DIDL-Lite>",
        xml::escape(&item.id),
        xml::escape(&item.parent_id),
        xml::escape(&item.title)
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hms() {
        assert_eq!(parse_hms("0:03:45"), Some(225));
        assert_eq!(parse_hms("1:00:01.500"), Some(3601));
        assert_eq!(parse_hms("NOT_IMPLEMENTED"), None);
        assert_eq!(format_hms(3725), "1:02:05");
    }

    #[test]
    fn favorite_with_resmd() {
        let inner = r#"<DIDL-Lite xmlns:dc="d"><item id="1004206cspotify" parentID="x" restricted="true"><dc:title>Daily Mix</dc:title><upnp:class>object.container.playlistContainer</upnp:class></item></DIDL-Lite>"#;
        let doc = format!(
            r#"<DIDL-Lite xmlns:dc="d" xmlns:upnp="u" xmlns:r="r"><item id="FV:2/7" parentID="FV:2" restricted="false"><dc:title>Daily Mix 1</dc:title><upnp:class>object.itemobject.item.sonos-favorite</upnp:class><res protocolInfo="x">x-rincon-cpcontainer:1006206c</res><upnp:albumArtURI>https://i.scdn.co/a.jpg</upnp:albumArtURI><r:description>Spotify</r:description><r:resMD>{}</r:resMD></item></DIDL-Lite>"#,
            xml::escape(inner)
        );
        let items = parse_didl(&doc);
        assert_eq!(items.len(), 1);
        let f = &items[0];
        assert_eq!(f.title, "Daily Mix 1");
        assert_eq!(f.uri.as_deref(), Some("x-rincon-cpcontainer:1006206c"));
        assert_eq!(f.description.as_deref(), Some("Spotify"));
        assert!(f.res_md.as_deref().unwrap().contains("playlistContainer"));
    }

    #[test]
    fn track_metadata() {
        let t = r#"<DIDL-Lite xmlns:dc="d" xmlns:upnp="u"><item id="-1" parentID="-1"><res duration="0:04:12">x-sonos-spotify:abc</res><upnp:albumArtURI>/getaa?s=1&amp;u=x</upnp:albumArtURI><dc:title>Song</dc:title><dc:creator>Band</dc:creator><upnp:album>LP</upnp:album></item></DIDL-Lite>"#;
        let i = parse_first(t).unwrap();
        assert_eq!(i.duration_secs, Some(252));
        assert_eq!(absolute_art(i.album_art.as_deref(), "10.0.0.2").unwrap(), "http://10.0.0.2:1400/getaa?s=1&u=x");
    }
}
