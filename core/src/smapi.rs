//! SMAPI: the SOAP protocol Sonos uses to talk to music services (Spotify, TIDAL, …).
//! Sonora links accounts exactly like the Sonos app (AppLink / DeviceLink sign-in in the
//! browser), searches and browses the service, and turns results into URIs the speakers
//! can play through the household's existing account.

use crate::error::SonosError;
use crate::xml::{self, Element};

const NS: &str = "http://www.sonos.com/Services/1.1";

#[derive(Debug, Clone, PartialEq, uniffi::Enum)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub enum AuthKind {
    Anonymous,
    AppLink,
    DeviceLink,
    UserId,
    Other,
}

#[derive(Debug, Clone)]
pub struct ServiceDescriptor {
    pub id: u32,
    pub name: String,
    pub uri: String,
    pub auth: AuthKind,
    pub manifest_uri: Option<String>,
}

impl ServiceDescriptor {
    /// Sonos "service type", used in account tokens (`SA_RINCON{type}_…`).
    pub fn service_type(&self) -> u32 {
        self.id * 256 + 7
    }
}

pub fn parse_service_list(doc: &str) -> Vec<ServiceDescriptor> {
    let Ok(root) = xml::parse(doc) else { return Vec::new() };
    root.children_named("Service")
        .filter_map(|s| {
            let auth = match s.child("Policy").and_then(|p| p.attr("Auth")) {
                Some("Anonymous") => AuthKind::Anonymous,
                Some("AppLink") => AuthKind::AppLink,
                Some("DeviceLink") => AuthKind::DeviceLink,
                Some("UserId") => AuthKind::UserId,
                _ => AuthKind::Other,
            };
            Some(ServiceDescriptor {
                id: s.attr("Id")?.parse().ok()?,
                name: s.attr("Name")?.to_string(),
                uri: s.attr("SecureUri").or(s.attr("Uri"))?.to_string(),
                auth,
                manifest_uri: s.child("Manifest").and_then(|m| m.attr("Uri")).map(str::to_string),
            })
        })
        .collect()
}

/// How the household's account for a service is addressed in URIs and metadata.
#[derive(Debug, Clone, PartialEq)]
pub struct AccountRef {
    pub sn: String,
    pub desc: String,
}

/// Learns `sid → (sn, desc)` from playable URIs and their DIDL metadata (favorites, queue…).
pub fn harvest_account(uri: &str, didl: Option<&str>) -> Option<(u32, AccountRef)> {
    let query = uri.split_once('?')?.1;
    let mut sid = None;
    let mut sn = None;
    for kv in query.split('&') {
        match kv.split_once('=') {
            Some(("sid", v)) => sid = v.parse::<u32>().ok(),
            Some(("sn", v)) => sn = Some(v.to_string()),
            _ => {}
        }
    }
    let sid = sid?;
    let desc = didl.and_then(|d| {
        let start = d.find("SA_RINCON")?;
        let end = d[start..].find('<').map(|e| start + e)?;
        Some(d[start..end].trim().to_string())
    });
    let desc = desc.filter(|d| d.starts_with("SA_RINCON"))?;
    Some((sid, AccountRef { sn: sn.unwrap_or_else(|| "1".into()), desc }))
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct ServiceCredentials {
    pub service_id: u32,
    pub token: String,
    pub key: String,
    pub device_id: String,
    pub household_id: String,
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct LinkRequest {
    pub service_id: u32,
    /// Open this in the browser so the user can sign in.
    pub url: String,
    /// Shown to the user only when `show_code` is true.
    pub code: String,
    pub show_code: bool,
    pub link_device_id: Option<String>,
    pub device_id: String,
    pub household_id: String,
}

/// A search scope offered by a service (Songs, Artists, Stations, Podcasts, …).
#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct SearchCategory {
    pub id: String,
    pub title: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct CategoryMapping {
    pub id: String,
    pub mapped_id: String,
    pub title: String,
}

fn category_title(id: &str) -> String {
    match id {
        "tracks" => "Songs".into(),
        "artists" => "Artists".into(),
        "albums" => "Albums".into(),
        "playlists" => "Playlists".into(),
        "stations" => "Stations".into(),
        "podcasts" => "Podcasts".into(),
        "shows" => "Shows".into(),
        "episodes" => "Episodes".into(),
        "audiobooks" => "Audiobooks".into(),
        "genres" => "Genres".into(),
        "composers" => "Composers".into(),
        "hosts" => "Hosts".into(),
        other => {
            let mut c = other.chars();
            c.next().map(|f| f.to_uppercase().collect::<String>() + c.as_str()).unwrap_or_default()
        }
    }
}

/// Reads `<SearchCategories>` from a service's presentation map, in display order.
pub fn parse_search_categories(doc: &str) -> Vec<CategoryMapping> {
    let mut out: Vec<CategoryMapping> = Vec::new();
    let Ok(root) = xml::parse(doc) else { return out };
    let Some(sc) = root.find("SearchCategories") else { return out };
    for c in &sc.children {
        let (id, mapped, title) = match c.local_name() {
            "Category" => {
                let (Some(id), Some(m)) = (c.attr("id"), c.attr("mappedId")) else { continue };
                (id.to_string(), m.to_string(), category_title(id))
            }
            "CustomCategory" => {
                let (Some(t), Some(m)) = (c.attr("stringId"), c.attr("mappedId")) else { continue };
                (m.to_string(), m.to_string(), t.to_string())
            }
            _ => continue,
        };
        // "all" duplicates the others; skip repeats of the same underlying search.
        if id == "all" || out.iter().any(|o| o.mapped_id == mapped) {
            continue;
        }
        out.push(CategoryMapping { id, mapped_id: mapped, title });
    }
    out
}

pub fn default_categories() -> Vec<CategoryMapping> {
    [("tracks", "track"), ("artists", "artist"), ("albums", "album"), ("playlists", "playlist")]
        .into_iter()
        .map(|(id, m)| CategoryMapping { id: id.into(), mapped_id: m.into(), title: category_title(id) })
        .collect()
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, uniffi::Enum)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub enum MediaKind {
    Track,
    Album,
    Artist,
    Playlist,
    Station,
    Folder,
}

#[derive(Debug, Clone, PartialEq, uniffi::Record)]
#[cfg_attr(feature = "serde", derive(serde::Serialize, serde::Deserialize), serde(rename_all = "camelCase"))]
pub struct MediaItem {
    pub service_id: u32,
    pub id: String,
    pub kind: MediaKind,
    pub title: String,
    pub subtitle: Option<String>,
    pub album: Option<String>,
    pub art_url: Option<String>,
    pub duration_secs: u32,
    pub can_play: bool,
    pub can_browse: bool,
    pub mime_type: Option<String>,
    /// SMAPI item type (`stream`, `program`, `track`, …), kept to build the right URI.
    pub item_type: String,
    /// A playlist the user owns on the service, which accepts new tracks (`readOnly="false"`).
    #[cfg_attr(feature = "serde", serde(default))]
    pub editable: bool,
}

fn text(el: &Element, name: &str) -> Option<String> {
    el.child_text(name).map(str::to_string)
}

fn truthy(el: &Element, name: &str, default: bool) -> bool {
    match el.child_text(name) {
        Some(v) => v == "true" || v == "1",
        None => default,
    }
}

fn kind_from(item_type: &str, collection: bool) -> MediaKind {
    match item_type {
        "track" | "audiobook" | "other" if !collection => MediaKind::Track,
        "stream" | "program" => MediaKind::Station,
        "album" => MediaKind::Album,
        "artist" => MediaKind::Artist,
        "playlist" | "albumList" | "trackList" | "artistTrackList" | "favorites" => MediaKind::Playlist,
        _ if !collection => MediaKind::Track,
        _ => MediaKind::Folder,
    }
}

/// Parses the `mediaCollection` / `mediaMetadata` entries of a search or getMetadata result.
pub fn parse_media_list(service_id: u32, result: &Element) -> (Vec<MediaItem>, u32) {
    let total = result.child_text("total").and_then(|t| t.parse().ok()).unwrap_or(0);
    let mut out = Vec::new();
    for el in &result.children {
        let collection = match el.local_name() {
            "mediaCollection" => true,
            "mediaMetadata" => false,
            _ => continue,
        };
        let Some(id) = text(el, "id") else { continue };
        let item_type = el.child_text("itemType").unwrap_or("");
        let kind = kind_from(item_type, collection);
        let tm = el.child("trackMetadata").or(el.child("streamMetadata"));
        let subtitle = text(el, "artist")
            .or_else(|| tm.and_then(|t| text(t, "artist")))
            .or_else(|| tm.and_then(|t| text(t, "albumArtist")))
            .or_else(|| text(el, "summary"));
        let art = text(el, "albumArtURI").or_else(|| tm.and_then(|t| text(t, "albumArtURI"))).or_else(|| tm.and_then(|t| text(t, "logo")));
        out.push(MediaItem {
            service_id,
            id,
            kind,
            title: text(el, "title").unwrap_or_default(),
            subtitle,
            album: tm.and_then(|t| text(t, "album")),
            art_url: art,
            duration_secs: tm.and_then(|t| t.child_text("duration")).and_then(|d| d.parse().ok()).unwrap_or(0),
            can_play: if collection { truthy(el, "canPlay", kind != MediaKind::Artist) } else { truthy(el, "canPlay", true) },
            can_browse: collection && truthy(el, "canEnumerate", true),
            mime_type: text(el, "mimeType"),
            item_type: item_type.to_string(),
            editable: collection && el.attr("readOnly") == Some("false"),
        });
    }
    (out, total)
}

/// Percent-encodes an item id the way Sonos expects inside URIs and DIDL ids.
pub fn quote(id: &str) -> String {
    let mut out = String::with_capacity(id.len() * 2);
    for b in id.bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02x}"));
        }
    }
    out
}

/// Which music service an item belongs to: the `sid=` in its URI, or else the service type in
/// its account tag (`SA_RINCON{type}_…`, where type = sid × 256 + 7).
pub fn service_id_of(uri: Option<&str>, didl: Option<&str>) -> Option<u32> {
    if let Some(sid) = uri
        .and_then(|u| u.split_once('?'))
        .and_then(|(_, q)| q.split('&').find_map(|kv| kv.strip_prefix("sid=")))
        .and_then(|v| v.parse().ok())
    {
        return Some(sid);
    }
    let d = didl?;
    let start = d.find("SA_RINCON")? + "SA_RINCON".len();
    let digits: String = d[start..].chars().take_while(|c| c.is_ascii_digit()).collect();
    let ty: u32 = digits.parse().ok()?;
    (ty >= 7 && (ty - 7) % 256 == 0).then(|| (ty - 7) / 256)
}

/// URI + DIDL metadata to enqueue or play a service item on a speaker.
pub fn playable(item: &MediaItem, acct: &AccountRef, service_name: &str) -> (String, String, bool) {
    let sid = item.service_id;
    let q = quote(&item.id);
    let (prefix, class, uri, is_container) = match item.kind {
        MediaKind::Track => {
            let uri = if item.id.starts_with("spotify:") {
                format!("x-sonos-spotify:{q}?sid={sid}&flags=8224&sn={}", acct.sn)
            } else {
                let ext = match item.mime_type.as_deref() {
                    Some("audio/flac") => ".flac",
                    Some("audio/mp4") | Some("audio/aac") => ".mp4",
                    Some("audio/mpeg") | Some("audio/mp3") => ".mp3",
                    _ => "",
                };
                format!("x-sonos-http:{q}{ext}?sid={sid}&flags=8232&sn={}", acct.sn)
            };
            ("10032020", "object.item.audioItem.musicTrack", uri, false)
        }
        MediaKind::Station => (
            "10092020",
            "object.item.audioItem.audioBroadcast",
            if item.item_type == "program" {
                format!("x-sonosapi-radio:{q}?sid={sid}&flags=8300&sn={}", acct.sn)
            } else {
                format!("x-sonosapi-stream:{q}?sid={sid}&flags=8224&sn={}", acct.sn)
            },
            false,
        ),
        MediaKind::Album => ("1004206c", "object.container.album.musicAlbum", String::new(), true),
        MediaKind::Playlist => ("1006206c", "object.container.playlistContainer", String::new(), true),
        MediaKind::Artist => ("10052064", "object.container.person.musicArtist", String::new(), true),
        MediaKind::Folder => ("10fe2064", "object.container", String::new(), true),
    };
    let didl_id = format!("{prefix}{q}");
    let uri = if is_container { format!("x-rincon-cpcontainer:{didl_id}?sid={sid}&flags=8300&sn={}", acct.sn) } else { uri };
    let didl = format!(
        r#"<DIDL-Lite xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/" xmlns:r="urn:schemas-rinconnetworks-com:metadata-1-0/" xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/"><item id="{}" parentID="" restricted="true"><dc:title>{}</dc:title><upnp:class>{class}</upnp:class><desc id="cdudn" nameSpace="urn:schemas-rinconnetworks-com:metadata-1-0/">{}</desc></item></DIDL-Lite>"#,
        xml::escape(&didl_id),
        xml::escape(&item.title),
        xml::escape(&acct.desc),
    );
    let _ = service_name;
    (uri, didl, is_container)
}

pub enum SmapiFault {
    /// The user hasn't finished signing in yet.
    NotLinkedRetry,
    /// Token expired; the service sent fresh credentials.
    TokenRefreshed { token: String, key: String },
    /// Token expired; call `refreshAuthToken` with the private key for a new one.
    TokenExpired,
    LoginRequired,
    Other(String),
}

pub fn classify_fault(doc: &Element) -> SmapiFault {
    let fs = doc.find("faultstring").map(|f| f.text.trim().to_string()).unwrap_or_default();
    let fc = doc.find("faultcode").map(|f| f.text.trim().to_string()).unwrap_or_default();
    let all = format!("{fc} {fs}");
    if let Some(r) = doc.find("refreshAuthTokenResult") {
        if let (Some(t), Some(k)) = (r.child_text("authToken"), r.child_text("privateKey")) {
            return SmapiFault::TokenRefreshed { token: t.to_string(), key: k.to_string() };
        }
    }
    if all.contains("NOT_LINKED_RETRY") {
        SmapiFault::NotLinkedRetry
    } else if all.contains("AuthTokenExpired") || all.contains("TokenRefreshRequired") {
        SmapiFault::TokenExpired
    } else if all.contains("LoginUnauthorized") || all.contains("LoginInvalid") || all.contains("NOT_LINKED_FAILURE") {
        SmapiFault::LoginRequired
    } else {
        SmapiFault::Other(if fs.is_empty() { fc } else { fs })
    }
}

pub struct Smapi<'a> {
    pub http: &'a reqwest::Client,
}

impl Smapi<'_> {
    pub async fn call(
        &self,
        endpoint: &str,
        action: &str,
        device_id: &str,
        login: Option<(&str, &str, &str)>,
        args: &[(&str, &str)],
    ) -> std::result::Result<Element, SmapiFaultOrError> {
        let mut header = format!(
            "<credentials xmlns=\"{NS}\"><deviceId>{}</deviceId><deviceProvider>Sonos</deviceProvider>",
            xml::escape(device_id)
        );
        if let Some((token, key, hh)) = login {
            header.push_str(&format!(
                "<loginToken><token>{}</token><key>{}</key><householdId>{}</householdId></loginToken>",
                xml::escape(token),
                xml::escape(key),
                xml::escape(hh)
            ));
        }
        header.push_str("</credentials>");
        let mut body = format!("<{action} xmlns=\"{NS}\">");
        for (k, v) in args {
            body.push_str(&format!("<{k}>{}</{k}>", xml::escape(v)));
        }
        body.push_str(&format!("</{action}>"));
        let envelope = format!(
            r#"<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Header>{header}</s:Header><s:Body>{body}</s:Body></s:Envelope>"#
        );
        let resp = self
            .http
            .post(endpoint)
            .header("Content-Type", "text/xml; charset=\"utf-8\"")
            .header("SOAPACTION", format!("\"{NS}#{action}\""))
            .header("Accept-Language", "en-US")
            .header("User-Agent", "Linux UPnP/1.0 Sonos/86.11-82170 (ZPS21)")
            .body(envelope)
            .send()
            .await
            .map_err(|e| SmapiFaultOrError::Error(e.into()))?;
        let text = resp.text().await.map_err(|e| SmapiFaultOrError::Error(e.into()))?;
        if std::env::var_os("SONORA_DEBUG_SMAPI").is_some() {
            eprintln!("--- SMAPI {action}\n{text}");
        }
        let doc = xml::parse(&text).map_err(|e| SmapiFaultOrError::Error(e.into()))?;
        if doc.find("Fault").is_some() {
            return Err(SmapiFaultOrError::Fault(classify_fault(&doc)));
        }
        let result = doc
            .child("Body")
            .and_then(|b| b.children.first())
            .cloned()
            .ok_or_else(|| SmapiFaultOrError::Error(SonosError::Parse("empty SMAPI response".into())))?;
        Ok(result)
    }
}

pub enum SmapiFaultOrError {
    Fault(SmapiFault),
    Error(SonosError),
}

impl From<SmapiFaultOrError> for SonosError {
    fn from(e: SmapiFaultOrError) -> Self {
        match e {
            SmapiFaultOrError::Error(e) => e,
            SmapiFaultOrError::Fault(SmapiFault::LoginRequired) => SonosError::Unsupported("Sign in to this service again in Sonora.".into()),
            SmapiFaultOrError::Fault(SmapiFault::NotLinkedRetry) => SonosError::Unsupported("Waiting for sign-in".into()),
            SmapiFaultOrError::Fault(SmapiFault::TokenRefreshed { .. }) | SmapiFaultOrError::Fault(SmapiFault::TokenExpired) => {
                SonosError::Unsupported("The music service sign-in needs refreshing; try again".into())
            }
            SmapiFaultOrError::Fault(SmapiFault::Other(m)) => SonosError::Unsupported(format!("Music service error: {m}")),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn harvests_spotify_account() {
        let uri = "x-rincon-cpcontainer:1006206cspotify%3aplaylist%3a37i9?sid=9&flags=8300&sn=8";
        let didl = r#"<DIDL-Lite><item id="x"><desc id="cdudn" nameSpace="urn:x">SA_RINCON2311_X_#Svc2311-0-Token</desc></item></DIDL-Lite>"#;
        let (sid, acct) = harvest_account(uri, Some(didl)).unwrap();
        assert_eq!(sid, 9);
        assert_eq!(acct, AccountRef { sn: "8".into(), desc: "SA_RINCON2311_X_#Svc2311-0-Token".into() });
        let (sid, acct) = harvest_account("x-sonosapi-stream:s1?sid=232&sn=3", Some("<desc>SA_RINCON59399_</desc>")).unwrap();
        assert_eq!((sid, acct.desc.as_str()), (232, "SA_RINCON59399_"));
        assert!(harvest_account("x-rincon-stream:RINCON_1", None).is_none());
    }

    #[test]
    fn builds_uris_matching_sonos_favorites() {
        let acct = AccountRef { sn: "8".into(), desc: "SA_RINCON2311_X_#Svc2311-0-Token".into() };
        let mk = |id: &str, kind| MediaItem {
            service_id: 9, id: id.into(), kind, title: "T".into(), subtitle: None, album: None, art_url: None,
            duration_secs: 0, can_play: true, can_browse: false, mime_type: None, item_type: String::new(), editable: false,
        };
        let (uri, didl, c) = playable(&mk("spotify:playlist:37i9dQZF1DWYcDQ1hSjOpY", MediaKind::Playlist), &acct, "Spotify");
        assert_eq!(uri, "x-rincon-cpcontainer:1006206cspotify%3aplaylist%3a37i9dQZF1DWYcDQ1hSjOpY?sid=9&flags=8300&sn=8");
        assert!(c && didl.contains("SA_RINCON2311_X_#Svc2311-0-Token"));
        let (uri, _, c) = playable(&mk("spotify:track:37dEc5qhZfcwCm0kJh3iwB", MediaKind::Track), &acct, "Spotify");
        assert_eq!(uri, "x-sonos-spotify:spotify%3atrack%3a37dEc5qhZfcwCm0kJh3iwB?sid=9&flags=8224&sn=8");
        assert!(!c);
        let tidal = AccountRef { sn: "18".into(), desc: "SA_RINCON44551_X_#Svc44551-0-Token".into() };
        let mut t = mk("track/377312318", MediaKind::Track);
        t.service_id = 174;
        t.mime_type = Some("audio/flac".into());
        assert_eq!(playable(&t, &tidal, "TIDAL").0, "x-sonos-http:track%2f377312318.flac?sid=174&flags=8232&sn=18");
    }

    #[test]
    fn service_of_favorites() {
        assert_eq!(service_id_of(Some("x-rincon-cpcontainer:1006206cspotify%3aplaylist%3a1?sid=9&flags=8300&sn=8"), None), Some(9));
        // Artist favorites have no URI; the account tag still identifies Spotify (type 2311).
        assert_eq!(service_id_of(None, Some("<desc>SA_RINCON2311_X_#Svc2311-0-Token</desc>")), Some(9));
        assert_eq!(service_id_of(Some("x-rincon-stream:RINCON_1"), None), None);
    }

    #[test]
    fn categories_from_presentation_maps() {
        let tunein = r#"<Presentation><PresentationMap type="Search"><Match><SearchCategories><Category id="stations" mappedId="search:station"/><Category id="podcasts" mappedId="search:show"/></SearchCategories></Match></PresentationMap></Presentation>"#;
        let c = parse_search_categories(tunein);
        assert_eq!(c.iter().map(|c| c.title.as_str()).collect::<Vec<_>>(), ["Stations", "Podcasts"]);
        let rp = r#"<P><SearchCategories><Category id="stations" mappedId="search/first"/><CustomCategory stringId="Radio Stations" mappedId="search/first"/></SearchCategories></P>"#;
        assert_eq!(parse_search_categories(rp).len(), 1);
        let spotify = r#"<P><SearchCategories><Category id="artists" mappedId="artist"/><Category id="tracks" mappedId="track"/><Category id="all" mappedId="all"/></SearchCategories></P>"#;
        assert_eq!(parse_search_categories(spotify).iter().map(|c| c.id.as_str()).collect::<Vec<_>>(), ["artists", "tracks"]);
    }

    #[test]
    fn parses_search_result() {
        let r = r#"<searchResult><index>0</index><count>2</count><total>40</total>
          <mediaCollection><id>spotify:album:1</id><itemType>album</itemType><title>Violator</title><artist>Depeche Mode</artist><albumArtURI>https://i/a.jpg</albumArtURI><canPlay>true</canPlay></mediaCollection>
          <mediaMetadata><id>spotify:track:2</id><itemType>track</itemType><title>Enjoy the Silence</title><mimeType>audio/x-spotify</mimeType><trackMetadata><artist>Depeche Mode</artist><album>Violator</album><duration>373</duration><albumArtURI>https://i/b.jpg</albumArtURI></trackMetadata></mediaMetadata>
        </searchResult>"#;
        let el = xml::parse(r).unwrap();
        let (items, total) = parse_media_list(9, &el);
        assert_eq!(total, 40);
        assert_eq!(items[0].kind, MediaKind::Album);
        assert_eq!(items[1].kind, MediaKind::Track);
        assert_eq!(items[1].duration_secs, 373);
        assert_eq!(items[1].subtitle.as_deref(), Some("Depeche Mode"));
    }
}
