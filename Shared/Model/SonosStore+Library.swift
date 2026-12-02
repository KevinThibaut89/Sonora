import Foundation

/// A name to ask for (new playlist, rename), answered in an alert hosted by the root view.
struct NamePrompt: Identifiable {
    let id = UUID()
    let title: String
    var message: String? = nil
    var initial: String = ""
    var action: String = "Save"
    let onSubmit: @MainActor (String) -> Void
}

/// A destructive action awaiting confirmation.
struct ConfirmRequest: Identifiable {
    let id = UUID()
    let title: String
    let message: String
    let action: String
    let onConfirm: @MainActor () -> Void
}

/// Something that can go into a playlist.
enum PlaylistEntry {
    case media(MediaItem)
    case library(LibraryItem)

    var title: String {
        switch self {
        case .media(let m): m.title
        case .library(let l): l.title
        }
    }
}

extension MediaItem {
    /// Tracks, albums and playlists can be added to playlists; stations and artists can't.
    var canAddToPlaylist: Bool { canPlay && [.track, .album, .playlist].contains(kind) }
    var canFavorite: Bool { canPlay && kind != .folder }
}

extension LibraryItem {
    var isFavorite: Bool { id.hasPrefix("FV:2/") }
    var isSonosPlaylist: Bool { id.hasPrefix("SQ:") }
    var isInput: Bool { subtitle == "Line-In" }
    var canAddToPlaylist: Bool { isFavorite && !isStream }
}

extension SonosStore {
    // MARK: - Feedback

    func show(_ message: String) {
        notice = message
        noticeTask?.cancel()
        noticeTask = Task {
            try? await Task.sleep(for: .seconds(3))
            if !Task.isCancelled { notice = nil }
        }
    }

    /// Runs a library edit, reports failures, reloads the library and confirms with `done`.
    private func edit(_ done: String?, reloadServices sid: UInt32? = nil, _ op: @escaping @Sendable (SonosController) async throws -> Void) {
        let c = controller
        Task {
            do {
                try await op(c)
                if let done { show(done) }
            } catch {
                report(error)
            }
            await loadLibrary()
            if let sid { await loadServicePlaylists(sid, force: true) }
        }
    }

    // MARK: - Favorites

    func addFavorite(_ item: MediaItem) {
        edit("Added “\(item.title)” to Favorites") { try await $0.addFavorite(item: item) }
    }

    func removeFavorite(_ item: LibraryItem) {
        confirmation = ConfirmRequest(
            title: "Remove “\(item.title)” from Sonos Favorites?",
            message: "It disappears from Favorites in every Sonos app.",
            action: "Remove"
        ) { [weak self] in
            guard let self else { return }
            favorites.removeAll { $0.id == item.id }
            edit(nil) { try await $0.removeFavorite(favoriteId: item.id) }
        }
    }

    // MARK: - Sonos playlists

    func add(_ entry: PlaylistEntry, to playlist: LibraryItem) {
        let pid = playlist.id
        edit("Added to “\(playlist.title)”") { c in
            switch entry {
            case .media(let m): try await c.addMediaToPlaylist(playlistId: pid, item: m)
            case .library(let l): try await c.addLibraryItemToPlaylist(playlistId: pid, itemId: l.id)
            }
        }
    }

    /// Asks for a name, creates a Sonos playlist and optionally adds `entry` to it.
    func promptNewPlaylist(adding entry: PlaylistEntry? = nil) {
        namePrompt = NamePrompt(title: "New Sonos Playlist", message: entry.map { "“\($0.title)” will be added to it." }, action: "Create") { [weak self] name in
            guard let self else { return }
            edit(entry == nil ? "Created “\(name)”" : "Added to “\(name)”") { c in
                let p = try await c.createPlaylist(title: name)
                switch entry {
                case .media(let m): try await c.addMediaToPlaylist(playlistId: p.id, item: m)
                case .library(let l): try await c.addLibraryItemToPlaylist(playlistId: p.id, itemId: l.id)
                case nil: break
                }
            }
        }
    }

    func promptSaveQueue() {
        guard let g = selectedGroup else { return }
        let gid = g.coordinatorId
        namePrompt = NamePrompt(title: "Save Queue as Playlist", message: "\(queue.count) songs from \(g.name).", action: "Save") { [weak self] name in
            self?.edit("Saved “\(name)”") { _ = try await $0.saveQueue(groupId: gid, title: name) }
        }
    }

    func promptRename(_ playlist: LibraryItem) {
        let pid = playlist.id
        namePrompt = NamePrompt(title: "Rename Playlist", initial: playlist.title, action: "Rename") { [weak self] name in
            guard name != playlist.title else { return }
            self?.edit(nil) { try await $0.renamePlaylist(playlistId: pid, title: name) }
        }
    }

    func deletePlaylist(_ playlist: LibraryItem) {
        confirmation = ConfirmRequest(
            title: "Delete “\(playlist.title)”?",
            message: "The playlist is removed from your Sonos system. This can't be undone.",
            action: "Delete Playlist"
        ) { [weak self] in
            guard let self else { return }
            if openPlaylist?.id == playlist.id { openPlaylist = nil }
            playlists.removeAll { $0.id == playlist.id }
            edit("Deleted “\(playlist.title)”") { try await $0.deletePlaylist(playlistId: playlist.id) }
        }
    }

    func playlistTracks(_ playlist: LibraryItem) async throws -> [QueueItem] {
        try await controller.playlistTracks(playlistId: playlist.id)
    }

    func removeFromPlaylist(_ playlist: LibraryItem, positions: [UInt32]) async throws {
        try await controller.removeFromPlaylist(playlistId: playlist.id, positions: positions)
    }

    func moveInPlaylist(_ playlist: LibraryItem, from: UInt32, to: UInt32) async throws {
        try await controller.moveInPlaylist(playlistId: playlist.id, from: from, to: to)
    }

    // MARK: - Service playlists (TIDAL, …)

    func loadServicePlaylists(_ sid: UInt32, force: Bool = false) async {
        guard force || servicePlaylists[sid] == nil else { return }
        guard services.first(where: { $0.id == sid })?.linked == true else { return }
        // A service without a playlist folder counts as having none (so pages stop waiting for it).
        servicePlaylists[sid] = (try? await controller.servicePlaylists(serviceId: sid)) ?? servicePlaylists[sid] ?? []
    }

    func add(_ item: MediaItem, toServicePlaylist playlist: MediaItem) {
        edit("Added to “\(playlist.title)”") { try await $0.addToServicePlaylist(playlist: playlist, item: item) }
    }

    func promptNewServicePlaylist(_ sid: UInt32, adding item: MediaItem?) {
        let name = services.first { $0.id == sid }?.name ?? "Service"
        namePrompt = NamePrompt(title: "New \(name) Playlist", message: item.map { "“\($0.title)” will be added to it." }, action: "Create") { [weak self] title in
            self?.edit(item == nil ? "Created “\(title)”" : "Added to “\(title)”", reloadServices: sid) { c in
                let p = try await c.createServicePlaylist(serviceId: sid, title: title)
                if let item { try await c.addToServicePlaylist(playlist: p, item: item) }
            }
        }
    }

    func promptRename(servicePlaylist p: MediaItem) {
        namePrompt = NamePrompt(title: "Rename Playlist", initial: p.title, action: "Rename") { [weak self] name in
            guard name != p.title else { return }
            self?.edit("Renamed to “\(name)”", reloadServices: p.serviceId) { try await $0.renameServicePlaylist(playlist: p, title: name) }
        }
    }

    func delete(servicePlaylist p: MediaItem) {
        let name = services.first { $0.id == p.serviceId }?.name ?? "the service"
        confirmation = ConfirmRequest(
            title: "Delete “\(p.title)”?",
            message: "The playlist is deleted from your \(name) account. This can't be undone.",
            action: "Delete Playlist"
        ) { [weak self] in
            self?.edit("Deleted “\(p.title)”", reloadServices: p.serviceId) { try await $0.deleteServicePlaylist(playlist: p) }
        }
    }

    // MARK: - Library pages (sidebar)

    /// Linked services whose library appears in the sidebar pages.
    var libraryServices: [MusicService] { searchSources.filter(\.linked) }

    /// Finds the service's collection folder ("My Collection", "My Music", "Your Library"…) and its sub-folders.
    func loadCollection(_ sid: UInt32) async {
        guard collections[sid] == nil else { return }
        do {
            let root = try await controller.browseMedia(serviceId: sid, id: "root")
            let names = ["my collection", "my music", "your library", "my library", "library", "collection", "favorites", "my favorites"]
            let home = root.first { names.contains($0.title.lowercased()) }
                ?? root.first { $0.title.lowercased().contains("collection") || $0.title.lowercased().contains("library") }
            var folders = root
            if let home { folders = try await controller.browseMedia(serviceId: sid, id: home.id) }
            var map: [LibraryPage: MediaItem] = [:]
            for f in folders where f.canBrowse {
                let t = f.title.lowercased()
                let page: LibraryPage? =
                    t.contains("playlist") ? .playlists
                    : t.contains("album") ? .albums
                    : (t.contains("track") || t.contains("song")) ? .songs
                    : t.contains("artist") ? .artists
                    : nil
                if let page, map[page] == nil { map[page] = f }
            }
            collections[sid] = map
        } catch {
            collections[sid] = [:]
        }
    }

    /// Contents of a sidebar page for one service (`nil` when the service has no such folder).
    func loadCollectionItems(_ sid: UInt32, _ page: LibraryPage, force: Bool = false) async throws {
        await loadCollection(sid)
        let key = "\(sid)/\(page.rawValue)"
        guard force || collectionItems[key] == nil, let folder = collections[sid]?[page] else { return }
        collectionItems[key] = try await controller.browseMedia(serviceId: sid, id: folder.id)
    }

    func collectionItems(_ sid: UInt32, _ page: LibraryPage) -> [MediaItem]? {
        collectionItems["\(sid)/\(page.rawValue)"]
    }

    // MARK: - Home layout

    func homeItems(_ section: HomeSection) -> [LibraryItem] {
        let fav = visibleFavorites
        let items: [LibraryItem] = switch section {
        case .music: fav.filter { !$0.isStream }
        case .radio: fav.filter { $0.isStream && !$0.isInput }
        case .inputs: fav.filter(\.isInput)
        case .playlists: playlists
        }
        return homeLayout.arranged(items, in: section, id: \.id)
    }

    func moveTile(_ id: String, before target: String?, in section: HomeSection) {
        homeLayout.moveTile(id, before: target, in: section, current: homeItems(section).map(\.id))
    }
}
