//! Editing the household's library: Sonos Favorites, Sonos playlists ("saved queues") and the
//! user's own playlists on music services that allow it over SMAPI (TIDAL, …).

use std::collections::VecDeque;

use super::*;
use crate::smapi::MediaKind;
use crate::xml;

/// `AddAtIndex` value meaning "append".
const APPEND: &str = "4294967295";

/// Containers worth opening while looking for a service's own playlists.
const LIBRARY_WORDS: [&str; 8] = ["collection", "library", "my music", "your music", "playlists", "mine", "my ", "own"];

impl Engine {
    async fn content(&self, ip: &str, action: &str, args: &[(&str, &str)]) -> Result<Args> {
        self.soap.call(ip, Service::ContentDirectory, action, args).await
    }

    fn library_ip(&self) -> Result<String> {
        self.any_player_ip().ok_or_else(|| not_found("speakers"))
    }

    /// How the household addresses a service's account in URIs and metadata.
    pub(super) fn account_for(&self, d: &ServiceDescriptor) -> Result<AccountRef> {
        let known = self.state.lock().accounts.get(&d.id).cloned();
        match known {
            Some(a) => Ok(a),
            // Radio directories need no account: Sonos addresses them by service type alone.
            None if d.auth == AuthKind::Anonymous => Ok(AccountRef { sn: "0".into(), desc: format!("SA_RINCON{}_", d.service_type()) }),
            None => Err(SonosError::Unsupported(format!("Add a {} favorite in the Sonos app once so Sonora can find your account.", d.name))),
        }
    }

    /// URI + metadata for a service item, the way the Sonos app stores them.
    async fn media_uri(&self, item: &MediaItem) -> Result<(String, String, ServiceDescriptor)> {
        self.ensure_services().await?;
        let d = self.descriptor(item.service_id)?;
        let acct = self.account_for(&d)?;
        let (uri, meta, _) = smapi::playable(item, &acct, &d.name);
        Ok((uri, meta, d))
    }

    /// A favorite or playlist from the library (browsing it first if needed).
    async fn library_item(&self, id: &str) -> Result<DidlItem> {
        if let Some(i) = self.state.lock().library.get(id).cloned() {
            return Ok(i);
        }
        let _ = self.favorites().await;
        let _ = self.playlists().await;
        self.state.lock().library.get(id).cloned().ok_or_else(|| not_found(format!("item {id}")))
    }

    // ------------------------------------------------------------------ Sonos Favorites

    /// Adds a service item (track, album, playlist, station…) to Sonos Favorites.
    pub async fn add_favorite(&self, item: MediaItem) -> Result<()> {
        let (uri, meta, d) = self.media_uri(&item).await?;
        let ordinal = self.favorites().await.map(|f| f.len()).unwrap_or(0);
        let description = match item.kind {
            MediaKind::Album => item.subtitle.as_ref().map(|a| format!("Album by {a}")).unwrap_or_else(|| format!("{} Album", d.name)),
            MediaKind::Playlist => format!("{} Playlist", d.name),
            MediaKind::Artist => format!("{} Artist", d.name),
            _ => d.name.clone(),
        };
        let el = didl::favorite_element(&item.title, &uri, item.mime_type.as_deref(), item.art_url.as_deref(), &description, &meta, ordinal);
        let ip = self.library_ip()?;
        self.content(&ip, "CreateObject", &[("ContainerID", "FV:2"), ("Elements", &el)]).await?;
        Ok(())
    }

    pub async fn remove_favorite(&self, id: &str) -> Result<()> {
        if !id.starts_with("FV:2/") {
            return Err(SonosError::Unsupported("Not a Sonos Favorite".into()));
        }
        let ip = self.library_ip()?;
        self.content(&ip, "DestroyObject", &[("ObjectID", id)]).await?;
        self.state.lock().library.remove(id);
        Ok(())
    }

    // ------------------------------------------------------------------ Sonos playlists

    async fn find_playlist(&self, id: &str) -> Result<LibraryItem> {
        self.playlists().await?.into_iter().find(|p| p.id == id).ok_or_else(|| not_found(format!("playlist {id}")))
    }

    /// Creates an empty Sonos playlist.
    pub async fn create_playlist(&self, title: &str) -> Result<LibraryItem> {
        let ip = self.library_ip()?;
        let r = self.avt(&ip, "CreateSavedQueue", &[("Title", title), ("EnqueuedURI", ""), ("EnqueuedURIMetaData", "")]).await?;
        self.find_playlist(r.get("AssignedObjectID")).await
    }

    /// Saves a group's queue as a new Sonos playlist.
    pub async fn save_queue(&self, group: &str, title: &str) -> Result<LibraryItem> {
        let (_, ip) = self.coordinator(group)?;
        let r = self.avt(&ip, "SaveQueue", &[("Title", title), ("ObjectID", "")]).await?;
        self.find_playlist(r.get("AssignedObjectID")).await
    }

    /// The playlist's current UpdateID, which every edit must quote.
    async fn playlist_update_id(&self, ip: &str, id: &str) -> Result<String> {
        let r = self
            .content(
                ip,
                "Browse",
                &[("ObjectID", id), ("BrowseFlag", "BrowseDirectChildren"), ("Filter", "*"), ("StartingIndex", "0"), ("RequestedCount", "1"), ("SortCriteria", "")],
            )
            .await?;
        Ok(r.get("UpdateID").to_string())
    }

    async fn add_uri_to_playlist(&self, playlist_id: &str, uri: &str, meta: &str) -> Result<()> {
        if !playlist_id.starts_with("SQ:") {
            return Err(SonosError::Unsupported("Not a Sonos playlist".into()));
        }
        if plays_directly(uri) {
            return Err(SonosError::Unsupported("Radio and inputs can't be added to a playlist.".into()));
        }
        let ip = self.library_ip()?;
        let update = self.playlist_update_id(&ip, playlist_id).await?;
        self.avt(&ip, "AddURIToSavedQueue", &[("ObjectID", playlist_id), ("UpdateID", &update), ("EnqueuedURI", uri), ("EnqueuedURIMetaData", meta), ("AddAtIndex", APPEND)])
            .await?;
        Ok(())
    }

    /// Appends a service item (a track, or every track of an album/playlist) to a Sonos playlist.
    pub async fn add_media_to_playlist(&self, playlist_id: &str, item: MediaItem) -> Result<()> {
        let (uri, meta, _) = self.media_uri(&item).await?;
        self.add_uri_to_playlist(playlist_id, &uri, &meta).await
    }

    /// Appends a Sonos Favorite or another Sonos playlist to a Sonos playlist.
    pub async fn add_library_item_to_playlist(&self, playlist_id: &str, item_id: &str) -> Result<()> {
        let item = self.library_item(item_id).await?;
        let uri = item.uri.clone().ok_or_else(|| SonosError::Unsupported("This item can't be added to a playlist.".into()))?;
        let meta = if item.id.starts_with("SQ:") { didl::playlist_metadata(&item) } else { item.res_md.clone().unwrap_or_default() };
        self.add_uri_to_playlist(playlist_id, &uri, &meta).await
    }

    pub async fn playlist_tracks(&self, playlist_id: &str) -> Result<Vec<QueueItem>> {
        let ip = self.library_ip()?;
        let items = self.browse(&ip, playlist_id).await?;
        Ok(queue_items(items, &ip))
    }

    /// Removes tracks (1-based positions) from a Sonos playlist.
    pub async fn remove_from_playlist(&self, playlist_id: &str, mut positions: Vec<u32>) -> Result<()> {
        positions.retain(|p| *p > 0);
        if positions.is_empty() {
            return Ok(());
        }
        positions.sort_unstable();
        positions.dedup();
        let list = positions.iter().map(|p| (p - 1).to_string()).collect::<Vec<_>>().join(",");
        let ip = self.library_ip()?;
        let update = self.playlist_update_id(&ip, playlist_id).await?;
        self.avt(&ip, "ReorderTracksInSavedQueue", &[("ObjectID", playlist_id), ("UpdateID", &update), ("TrackList", &list), ("NewPositionList", "")])
            .await?;
        Ok(())
    }

    /// Moves the track at `from` so it ends up at `to` (both 1-based).
    pub async fn move_in_playlist(&self, playlist_id: &str, from: u32, to: u32) -> Result<()> {
        if from == 0 || to == 0 || from == to {
            return Ok(());
        }
        let ip = self.library_ip()?;
        let update = self.playlist_update_id(&ip, playlist_id).await?;
        let (f, t) = ((from - 1).to_string(), (to - 1).to_string());
        self.avt(&ip, "ReorderTracksInSavedQueue", &[("ObjectID", playlist_id), ("UpdateID", &update), ("TrackList", &f), ("NewPositionList", &t)])
            .await?;
        Ok(())
    }

    pub async fn rename_playlist(&self, playlist_id: &str, title: &str) -> Result<()> {
        let old = self.library_item(playlist_id).await?.title;
        let ip = self.library_ip()?;
        let current = format!("<dc:title>{}</dc:title>", xml::escape(&old));
        let new = format!("<dc:title>{}</dc:title>", xml::escape(title));
        self.content(&ip, "UpdateObject", &[("ObjectID", playlist_id), ("CurrentTagValue", &current), ("NewTagValue", &new)]).await?;
        Ok(())
    }

    pub async fn delete_playlist(&self, playlist_id: &str) -> Result<()> {
        if !playlist_id.starts_with("SQ:") {
            return Err(SonosError::Unsupported("Not a Sonos playlist".into()));
        }
        let ip = self.library_ip()?;
        self.content(&ip, "DestroyObject", &[("ObjectID", playlist_id)]).await?;
        self.state.lock().library.remove(playlist_id);
        Ok(())
    }

    // ------------------------------------------------------------------ service playlists

    async fn media_page(&self, sid: u32, id: &str) -> Result<(Vec<MediaItem>, u32)> {
        let r = self.smapi(sid, "getMetadata", &[("id", id), ("index", "0"), ("count", "200"), ("recursive", "false")]).await?;
        let result = r.child("getMetadataResult").unwrap_or(&r);
        Ok(smapi::parse_media_list(sid, result))
    }

    /// Finds the container that lists the user's own playlists by walking the service's
    /// "My Collection"-style folders (a handful of requests, remembered afterwards).
    async fn user_playlists_container(&self, sid: u32) -> Result<Option<String>> {
        if let Some(c) = self.state.lock().user_playlists.get(&sid) {
            return Ok(c.clone());
        }
        self.ensure_services().await?;
        let mut frontier = VecDeque::from([("root".to_string(), 0u8)]);
        let (mut calls, mut found, mut fallback) = (0, None, None);
        while let Some((id, depth)) = frontier.pop_front() {
            if calls >= 14 {
                break;
            }
            calls += 1;
            let Ok((items, _)) = self.media_page(sid, &id).await else { continue };
            if items.iter().any(|i| i.editable) {
                found = Some(id);
                break;
            }
            if depth >= 3 {
                continue;
            }
            let mut next: Vec<(u8, String)> = items
                .iter()
                .filter(|i| i.can_browse)
                .filter_map(|i| {
                    let t = format!("{} ", i.title.to_lowercase());
                    let own = ["own", "my playlists", "your playlists", "created"].iter().any(|w| t.contains(w));
                    if own && fallback.is_none() {
                        fallback = Some(i.id.clone());
                    }
                    let rank = if own { 0 } else if t.contains("playlists") { 1 } else { 2 };
                    LIBRARY_WORDS.iter().any(|w| t.contains(w)).then(|| (rank, i.id.clone()))
                })
                .collect();
            next.sort();
            frontier.extend(next.into_iter().map(|(_, id)| (id, depth + 1)));
        }
        let result = found.or(fallback);
        self.state.lock().user_playlists.insert(sid, result.clone());
        Ok(result)
    }

    /// The user's own playlists on a service that can be added to (empty when it has none or
    /// doesn't support editing over Sonos).
    pub async fn service_playlists(&self, sid: u32) -> Result<Vec<MediaItem>> {
        let Some(container) = self.user_playlists_container(sid).await? else { return Ok(Vec::new()) };
        Ok(self.media_page(sid, &container).await?.0.into_iter().filter(|i| i.editable).collect())
    }

    pub async fn create_service_playlist(&self, sid: u32, title: &str) -> Result<MediaItem> {
        let parent = self.user_playlists_container(sid).await?.unwrap_or_default();
        let r = self.smapi(sid, "createContainer", &[("containerType", "playlist"), ("title", title), ("parentId", &parent), ("seedId", "")]).await?;
        let r = r.find("createContainerResult").unwrap_or(&r);
        let id = r.find("id").map(|e| e.text.trim().to_string()).filter(|s| !s.is_empty());
        let id = id.ok_or_else(|| SonosError::Unsupported("The service didn't create the playlist.".into()))?;
        Ok(MediaItem {
            service_id: sid,
            id,
            kind: MediaKind::Playlist,
            title: title.to_string(),
            subtitle: None,
            album: None,
            art_url: None,
            duration_secs: 0,
            can_play: true,
            can_browse: true,
            mime_type: None,
            item_type: "trackList".into(),
            editable: true,
        })
    }

    /// Adds a service item (track, album…) to one of the user's playlists on the same service.
    pub async fn add_to_service_playlist(&self, playlist: MediaItem, item: MediaItem) -> Result<()> {
        if playlist.service_id != item.service_id {
            let d = self.descriptor(playlist.service_id)?;
            return Err(SonosError::Unsupported(format!("Only {} music can be added to this playlist.", d.name)));
        }
        let (_, total) = self.media_page(playlist.service_id, &playlist.id).await.unwrap_or_default();
        let index = total.to_string();
        self.smapi(playlist.service_id, "addToContainer", &[("id", &item.id), ("parentId", &playlist.id), ("index", &index), ("updateId", "")]).await?;
        Ok(())
    }

    pub async fn rename_service_playlist(&self, playlist: MediaItem, title: &str) -> Result<()> {
        self.smapi(playlist.service_id, "renameContainer", &[("id", &playlist.id), ("title", title)]).await?;
        Ok(())
    }

    pub async fn delete_service_playlist(&self, playlist: MediaItem) -> Result<()> {
        self.smapi(playlist.service_id, "deleteContainer", &[("id", &playlist.id)]).await?;
        Ok(())
    }
}

/// Queue / playlist rows from browsed DIDL items.
pub(super) fn queue_items(items: Vec<DidlItem>, ip: &str) -> Vec<QueueItem> {
    items
        .into_iter()
        .enumerate()
        .map(|(n, i)| QueueItem {
            position: n as u32 + 1,
            title: i.title,
            artist: i.artist,
            album: i.album,
            art_url: absolute_art(i.album_art.as_deref(), ip),
            duration_secs: i.duration_secs.unwrap_or(0),
        })
        .collect()
}
