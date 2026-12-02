import Foundation
import Observation
import SwiftUI

/// Main-actor façade over the Rust core. Views observe it; commands go through it.
@MainActor
@Observable
final class SonosStore {
    static let shared = SonosStore()

    let controller: SonosController
    private(set) var household = Household(status: .searching, offline: [], liveEvents: false, groups: [], players: [])
    var favorites: [LibraryItem] = []
    var playlists: [LibraryItem] = []
    private(set) var queue: [QueueItem] = []
    private(set) var libraryLoaded = false
    private(set) var services: [MusicService] = []
    /// The sign-in in progress, while we wait for the user to finish in the browser.
    private(set) var linking: LinkRequest?
    var searchServiceId: UInt32? {
        didSet { UserDefaults.standard.set(searchServiceId.map { Int($0) }, forKey: "searchService") }
    }
    var errorMessage: String?
    /// A short confirmation ("Added to Friday Night Mix"), shown like errors.
    var notice: String?

    // Library editing
    var homeLayout = HomeLayout.load() { didSet { homeLayout.save() } }
    #if DEBUG
    var editingHome = ProcessInfo.processInfo.environment["SONORA_DEBUG_EDIT_HOME"] != nil
    #else
    var editingHome = false
    #endif
    /// The user's own playlists per service (TIDAL, …), for "Add to Playlist".
    var servicePlaylists: [UInt32: [MediaItem]] = [:]
    /// Each service's "My Collection" folders (albums, songs, artists…), found by browsing its root.
    var collections: [UInt32: [LibraryPage: MediaItem]] = [:]
    /// Loaded contents of those folders, keyed by `"sid/page"`.
    var collectionItems: [String: [MediaItem]] = [:]
    /// Pending UI requests raised from menus, presented by the root view.
    var namePrompt: NamePrompt?
    var confirmation: ConfirmRequest?
    var openPlaylist: LibraryItem?
    /// The song highlighted in search / browse results (Mac: click selects, double-click plays).
    var selectedMediaId: String?
    /// Bumped to move keyboard focus to the search field (or open the Search tab on iOS).
    var focusSearchToken = 0

    /// Any member of the selected group; follows the room through regrouping.
    private(set) var selectedPlayerId: String? {
        didSet { UserDefaults.standard.set(selectedPlayerId, forKey: "selectedPlayer") }
    }

    @ObservationIgnored private var listener: Listener?
    @ObservationIgnored private var lastTrackKey: String?
    @ObservationIgnored private var errorTask: Task<Void, Never>?
    @ObservationIgnored var noticeTask: Task<Void, Never>?
    @ObservationIgnored var onSelectedGroupChange: ((RoomGroup?) -> Void)?
    @ObservationIgnored var onTrackChange: ((RoomGroup) -> Void)?

    private init() {
        let cache = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
            .appendingPathComponent(Bundle.main.bundleIdentifier ?? "Sonora", isDirectory: true)
        controller = SonosController(cacheDir: cache.path)
        selectedPlayerId = UserDefaults.standard.string(forKey: "selectedPlayer")
        let l = Listener(store: self)
        listener = l
        controller.setServiceCredentials(credentials: CredentialStore.loadAll())
        if let sid = UserDefaults.standard.object(forKey: "searchService") as? Int { searchServiceId = UInt32(sid) }
        controller.start(listener: l)
        household = controller.household()
    }

    // MARK: - Derived state

    var groups: [RoomGroup] { household.groups }
    var players: [Player] { household.players }
    var isConnected: Bool { household.status == .connected && !household.groups.isEmpty }
    var isAnythingPlaying: Bool { household.groups.contains { $0.playback == .playing } }

    var selectedGroup: RoomGroup? {
        if let id = selectedPlayerId, let g = groups.first(where: { $0.memberIds.contains(id) }) { return g }
        return groups.first(where: { $0.playback == .playing }) ?? groups.first
    }

    func player(_ id: String) -> Player? { players.first { $0.id == id } }
    func members(of g: RoomGroup) -> [Player] { g.memberIds.compactMap(player) }

    func coordinator(of g: RoomGroup) -> Player? { player(g.coordinatorId) }

    func symbol(for g: RoomGroup) -> String {
        guard let p = coordinator(of: g) else { return "hifispeaker.fill" }
        return RoomIcon.symbol(icon: p.icon, name: p.name, model: p.model, hasTV: p.hasTvInput)
    }

    func symbol(for p: Player) -> String {
        RoomIcon.symbol(icon: p.icon, name: p.name, model: p.model, hasTV: p.hasTvInput)
    }

    /// Elapsed playback time, interpolated between updates from the speakers.
    func elapsed(_ g: RoomGroup, at date: Date = .now) -> Double {
        var e = g.positionSecs
        if g.playback == .playing {
            e += max(0, date.timeIntervalSince1970 - Double(g.positionTimestampMs) / 1000)
        }
        if let d = g.track?.durationSecs, d > 0 { e = min(e, Double(d)) }
        return e
    }

    // MARK: - Updates from the core

    fileprivate func apply(_ h: Household) {
        let oldGroup = selectedGroup
        household = h
        let newGroup = selectedGroup
        if selectedPlayerId == nil || newGroup?.memberIds.contains(selectedPlayerId ?? "") != true {
            if let g = newGroup { selectedPlayerId = g.coordinatorId }
        }
        if oldGroup?.coordinatorId != newGroup?.coordinatorId || oldGroup != newGroup {
            onSelectedGroupChange?(newGroup)
        }
        if let g = newGroup {
            let key = "\(g.coordinatorId)|\(g.track?.uri ?? "")|\(g.track?.title ?? "")"
            if key != lastTrackKey {
                let first = lastTrackKey == nil
                lastTrackKey = key
                if !first { onTrackChange?(g) }
                Task { await loadQueue() }
            } else if oldGroup?.queueLength != g.queueLength {
                Task { await loadQueue() }
            }
        }
        if h.status == .connected && !libraryLoaded {
            libraryLoaded = true
            Task {
                await loadLibrary()
                await loadServices()
            }
        }
    }

    fileprivate func queueChanged(groupId: String) {
        guard let g = selectedGroup, g.id == groupId || g.coordinatorId == groupId else { return }
        Task { await loadQueue() }
    }

    func loadQueue() async {
        guard let g = selectedGroup else { queue = []; return }
        do {
            let items = try await controller.queue(groupId: g.coordinatorId)
            if selectedGroup?.coordinatorId == g.coordinatorId { queue = items }
        } catch {
            queue = []
        }
    }

    func loadLibrary() async {
        async let f = try? controller.favorites()
        async let p = try? controller.playlists()
        let (fav, pl) = await (f, p)
        if let fav { favorites = fav }
        if let pl { playlists = pl }
    }

    /// Waits (briefly) for the first household load; used by App Intents launched cold.
    func waitUntilReady(timeout: Duration = .seconds(8)) async -> Bool {
        let deadline = ContinuousClock.now + timeout
        while !isConnected {
            if ContinuousClock.now > deadline { return false }
            try? await Task.sleep(for: .milliseconds(100))
        }
        return true
    }

    // MARK: - Music services & search

    var searchService: MusicService? { searchSources.first { $0.id == searchServiceId } ?? searchSources.first }

    /// Sources switched on in Settings ▸ Sources. Until the user changes anything, every source
    /// that's ready to use is on.
    private var enabledSourceIDs: Set<UInt32>? = (UserDefaults.standard.array(forKey: "enabledSources") as? [Int]).map { Set($0.map(UInt32.init)) } {
        didSet { UserDefaults.standard.set(enabledSourceIDs.map { $0.map(Int.init) }, forKey: "enabledSources") }
    }

    func isEnabled(_ s: MusicService) -> Bool { enabledSourceIDs?.contains(s.id) ?? s.linked }

    func setEnabled(_ s: MusicService, _ on: Bool) {
        var set = enabledSourceIDs ?? Set(services.filter(\.linked).map(\.id))
        if on { set.insert(s.id) } else { set.remove(s.id) }
        enabledSourceIDs = set
    }

    /// Favorites from sources switched on in Settings ▸ Sources, plus anything not tied to a
    /// service (inputs, radio directories Sonos plays without an account). Until the service list
    /// has loaded, everything shows.
    var visibleFavorites: [LibraryItem] {
        guard !services.isEmpty else { return favorites }
        return favorites.filter { item in
            guard let sid = item.serviceId, let s = services.first(where: { $0.id == sid }) else { return true }
            return isEnabled(s)
        }
    }

    /// What the search source menu offers.
    var searchSources: [MusicService] { services.filter { isEnabled($0) } }

    /// Small logos for each service (loaded from the service's own website).
    private(set) var serviceIcons: [UInt32: PlatformImage] = [:]

    private func loadServiceIcons() async {
        for s in services where serviceIcons[s.id] == nil {
            if let img = await ServiceIcon.load(name: s.name) { serviceIcons[s.id] = img }
        }
    }

    func loadServices() async {
        guard let list = try? await controller.musicServices() else { return }
        services = list
        if searchServiceId == nil || !searchSources.contains(where: { $0.id == searchServiceId }) {
            searchServiceId = searchSources.first?.id
        }
        await loadServiceIcons()
        // "Add to Playlist" menus can't load lazily, so find the user's own playlists up front.
        for s in searchSources where s.linked { await loadServicePlaylists(s.id) }
    }

    /// Opens the service's sign-in page and waits (up to 5 minutes) for the user to finish.
    func connect(_ service: MusicService) {
        let c = controller
        Task {
            do {
                let req = try await c.beginLink(serviceId: service.id)
                linking = req
                if let url = URL(string: req.url) { Platform.open(url) }
                for _ in 0..<150 {
                    try await Task.sleep(for: .seconds(2))
                    guard linking?.code == req.code else { return }
                    if let creds = try await c.pollLink(request: req) {
                        CredentialStore.save(creds)
                        linking = nil
                        await loadServices()
                        if let s = services.first(where: { $0.id == service.id }) { setEnabled(s, true) }
                        searchServiceId = service.id
                        return
                    }
                }
                linking = nil
            } catch {
                linking = nil
                report(error)
            }
        }
    }

    func cancelLinking() { linking = nil }

    func disconnect(_ service: MusicService) {
        CredentialStore.delete(service.id)
        controller.forgetService(serviceId: service.id)
        Task { await loadServices() }
    }

    fileprivate func credentialsChanged(_ c: ServiceCredentials) { CredentialStore.save(c) }

    fileprivate func credentialsRevoked(_ id: UInt32) {
        CredentialStore.delete(id)
        Task { await loadServices() }
    }

    struct SearchSection: Sendable, Identifiable {
        let category: SearchCategory
        let items: [MediaItem]
        var id: String { category.id }
    }

    @ObservationIgnored private var categoryCache: [UInt32: [SearchCategory]] = [:]

    /// Searches every category the service offers (Songs, Artists… or Stations, Podcasts…), in parallel.
    func search(_ term: String, in sid: UInt32) async throws -> [SearchSection] {
        let c = controller
        let cats: [SearchCategory]
        if let cached = categoryCache[sid] {
            cats = cached
        } else {
            cats = try await c.searchCategories(serviceId: sid)
            categoryCache[sid] = cats
        }
        var firstError: Error?
        let sections = await withTaskGroup(of: (Int, [MediaItem]?, Error?).self) { group in
            for (i, cat) in cats.enumerated() {
                group.addTask {
                    do { return (i, try await c.search(serviceId: sid, categoryId: cat.id, term: term, count: 16), nil) } catch { return (i, nil, error) }
                }
            }
            var out = [Int: [MediaItem]]()
            for await (i, items, err) in group {
                if let items { out[i] = items } else if firstError == nil { firstError = err }
            }
            return cats.enumerated().compactMap { i, cat in out[i].flatMap { $0.isEmpty ? nil : SearchSection(category: cat, items: $0) } }
        }
        // Only fail when nothing came back at all; one unsupported category shouldn't hide the rest.
        if sections.isEmpty, let firstError { throw firstError }
        return sections
    }

    // MARK: Recent searches

    private(set) var recentSearches: [String] = UserDefaults.standard.stringArray(forKey: "recentSearches") ?? []

    func addRecentSearch(_ term: String) {
        let t = term.trimmingCharacters(in: .whitespacesAndNewlines)
        guard t.count >= 2 else { return }
        // Typing "daft punk" shouldn't leave "daft" behind: a longer search replaces its prefixes.
        recentSearches.removeAll { $0.caseInsensitiveCompare(t) == .orderedSame || t.lowercased().hasPrefix($0.lowercased()) }
        recentSearches.insert(t, at: 0)
        recentSearches = Array(recentSearches.prefix(10))
        UserDefaults.standard.set(recentSearches, forKey: "recentSearches")
    }

    func removeRecentSearch(_ term: String) {
        recentSearches.removeAll { $0 == term }
        UserDefaults.standard.set(recentSearches, forKey: "recentSearches")
    }

    func clearRecentSearches() {
        recentSearches = []
        UserDefaults.standard.removeObject(forKey: "recentSearches")
    }

    // MARK: Alarms

    private(set) var alarms: [Alarm] = []

    func loadAlarms() async {
        if let a = try? await controller.alarms() { alarms = a }
    }

    func saveAlarm(_ alarm: Alarm, favoriteId: String?) {
        let c = controller
        Task {
            do { alarms = try await c.saveAlarm(alarm: alarm, favoriteId: favoriteId) } catch { report(error) }
        }
    }

    func deleteAlarm(_ alarm: Alarm) {
        let c = controller, id = alarm.id
        alarms.removeAll { $0.id == id }
        Task {
            do { alarms = try await c.deleteAlarm(alarmId: id) } catch { report(error) }
        }
    }

    func browse(_ item: MediaItem) async throws -> [MediaItem] {
        try await controller.browseMedia(serviceId: item.serviceId, id: item.id)
    }

    func play(_ item: MediaItem, _ action: QueueAction = .playNow, in g: RoomGroup? = nil) {
        guard let id = (g ?? selectedGroup)?.coordinatorId else { return }
        run { try await $0.playMedia(groupId: id, item: item, action: action) }
    }

    // MARK: - Selection

    func select(_ group: RoomGroup) { selectedPlayerId = group.coordinatorId }
    func select(playerId: String) { selectedPlayerId = playerId }

    // MARK: - Commands

    func report(_ error: Error) {
        errorMessage = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        errorTask?.cancel()
        errorTask = Task {
            try? await Task.sleep(for: .seconds(4))
            if !Task.isCancelled { errorMessage = nil }
        }
    }

    private func run(_ op: @escaping @Sendable (SonosController) async throws -> Void) {
        let c = controller
        Task {
            do { try await op(c) } catch { report(error) }
        }
    }

    func togglePlayPause(_ g: RoomGroup? = nil) {
        guard let g = g ?? selectedGroup else { return }
        let id = g.coordinatorId
        run { try await $0.togglePlayPause(groupId: id) }
    }

    func play(_ g: RoomGroup? = nil) {
        guard let id = (g ?? selectedGroup)?.coordinatorId else { return }
        run { try await $0.play(groupId: id) }
    }

    func pause(_ g: RoomGroup? = nil) {
        guard let id = (g ?? selectedGroup)?.coordinatorId else { return }
        run { try await $0.pause(groupId: id) }
    }

    func pauseAll() {
        for g in groups where g.isPlaying { pause(g) }
    }

    func next(_ g: RoomGroup? = nil) {
        guard let id = (g ?? selectedGroup)?.coordinatorId else { return }
        run { try await $0.next(groupId: id) }
    }

    func previous(_ g: RoomGroup? = nil) {
        guard let g = g ?? selectedGroup else { return }
        let id = g.coordinatorId
        // Like every music app: restart the song unless we're near its start.
        if g.canSeek && elapsed(g) > 4 {
            run { try await $0.seek(groupId: id, seconds: 0) }
        } else {
            run { try await $0.previous(groupId: id) }
        }
    }

    func seek(_ g: RoomGroup, to seconds: Double) {
        let id = g.coordinatorId
        let s = UInt32(max(0, seconds))
        run { try await $0.seek(groupId: id, seconds: s) }
    }

    func setVolume(_ g: RoomGroup, _ value: Double) {
        do { try controller.setGroupVolume(groupId: g.coordinatorId, volume: UInt16(value.clamped(0, 100).rounded())) } catch { report(error) }
    }

    func adjustVolume(_ g: RoomGroup? = nil, by delta: Int16) {
        guard let g = g ?? selectedGroup else { return }
        do { _ = try controller.adjustGroupVolume(groupId: g.coordinatorId, delta: delta) } catch { report(error) }
    }

    func setVolume(_ p: Player, _ value: Double) {
        do { try controller.setPlayerVolume(playerId: p.id, volume: UInt16(value.clamped(0, 100).rounded())) } catch { report(error) }
    }

    func toggleMute(_ g: RoomGroup? = nil) {
        guard let g = g ?? selectedGroup else { return }
        let id = g.coordinatorId, muted = !g.muted
        run { try await $0.setGroupMute(groupId: id, muted: muted) }
    }

    func setMute(_ p: Player, _ muted: Bool) {
        let id = p.id
        run { try await $0.setPlayerMute(playerId: id, muted: muted) }
    }

    func toggleShuffle(_ g: RoomGroup) {
        let id = g.coordinatorId, shuffle = !g.shuffle, rep = g.repeat
        run { try await $0.setPlayMode(groupId: id, shuffle: shuffle, repeat: rep) }
    }

    func cycleRepeat(_ g: RoomGroup) {
        let next: RepeatMode = switch g.repeat {
        case .off: .all
        case .all: .one
        case .one: .off
        }
        let id = g.coordinatorId, shuffle = g.shuffle
        run { try await $0.setPlayMode(groupId: id, shuffle: shuffle, repeat: next) }
    }

    func setCrossfade(_ g: RoomGroup, _ on: Bool) {
        let id = g.coordinatorId
        run { try await $0.setCrossfade(groupId: id, enabled: on) }
    }

    func setSleepTimer(_ g: RoomGroup, minutes: Int) {
        let id = g.coordinatorId
        run { try await $0.setSleepTimer(groupId: id, minutes: UInt32(minutes)) }
    }

    func play(_ item: LibraryItem, _ action: QueueAction = .replaceQueue, in g: RoomGroup? = nil) {
        guard let id = (g ?? selectedGroup)?.coordinatorId else { return }
        let itemId = item.id
        run { try await $0.playItem(groupId: id, itemId: itemId, action: action) }
    }

    func playQueue(at position: UInt32) {
        guard let id = selectedGroup?.coordinatorId else { return }
        run { try await $0.playQueuePosition(groupId: id, position: position) }
    }

    func removeFromQueue(_ positions: [UInt32]) {
        guard let id = selectedGroup?.coordinatorId else { return }
        // Remove from the end so earlier positions stay valid.
        let sorted = positions.sorted(by: >)
        queue.removeAll { positions.contains($0.position) }
        run { c in
            for p in sorted { try await c.removeQueuePosition(groupId: id, position: p) }
        }
    }

    func moveQueue(from: UInt32, to: UInt32) {
        guard let id = selectedGroup?.coordinatorId, from != to else { return }
        if let i = queue.firstIndex(where: { $0.position == from }) {
            var q = queue
            let item = q.remove(at: i)
            q.insert(item, at: min(Int(to) - 1, q.count))
            queue = q.enumerated().map { idx, it in
                QueueItem(position: UInt32(idx + 1), title: it.title, artist: it.artist, album: it.album, artUrl: it.artUrl, durationSecs: it.durationSecs)
            }
        }
        run { try await $0.moveQueueItem(groupId: id, from: from, to: to) }
    }

    func clearQueue() {
        guard let id = selectedGroup?.coordinatorId else { return }
        queue = []
        run { try await $0.clearQueue(groupId: id) }
    }

    func setMembers(of g: RoomGroup, to members: [String]) {
        let id = g.coordinatorId
        run { try await $0.setGroupMembers(groupId: id, memberIds: members) }
    }

    func join(_ playerId: String, into g: RoomGroup) {
        guard playerId != g.coordinatorId, !g.memberIds.contains(playerId) else { return }
        let id = g.coordinatorId
        run { try await $0.join(playerId: playerId, groupId: id) }
    }

    func ungroup(_ playerId: String) {
        run { try await $0.leave(playerId: playerId) }
    }

    /// Takes a room out of a group; if it was the room being controlled, control stays with the group.
    func remove(_ p: Player, from g: RoomGroup) {
        if p.id == selectedPlayerId, let other = g.memberIds.first(where: { $0 != p.id }) {
            selectedPlayerId = other
        }
        ungroup(p.id)
    }

    /// Splits a group so every room plays on its own again.
    func ungroupAll(_ g: RoomGroup) {
        for id in g.memberIds where id != g.coordinatorId { ungroup(id) }
    }

    func groupAll(into g: RoomGroup) {
        setMembers(of: g, to: players.map(\.id))
    }

    func setEQ(_ p: Player, _ setting: EqSetting) {
        let id = p.id
        run { try await $0.setEq(playerId: id, setting: setting) }
    }

    func playTV(_ p: Player) {
        let id = p.id
        run { try await $0.playTv(playerId: id) }
    }

    func playLineIn(from p: Player, in g: RoomGroup? = nil) {
        guard let gid = (g ?? selectedGroup)?.coordinatorId else { return }
        let src = p.id
        run { try await $0.playLineIn(groupId: gid, sourcePlayerId: src) }
    }

    func reconnect() { controller.reconnect() }
}

/// Receives callbacks on a core thread and forwards them, in order, to the main actor.
private final class Listener: HouseholdListener, @unchecked Sendable {
    weak var store: SonosStore?

    init(store: SonosStore) { self.store = store }

    func householdChanged(household: Household) {
        DispatchQueue.main.async { [weak self] in
            MainActor.assumeIsolated { self?.store?.apply(household) }
        }
    }

    func queueChanged(groupId: String) {
        DispatchQueue.main.async { [weak self] in
            MainActor.assumeIsolated { self?.store?.queueChanged(groupId: groupId) }
        }
    }

    func credentialsChanged(credentials: ServiceCredentials) {
        DispatchQueue.main.async { [weak self] in
            MainActor.assumeIsolated { self?.store?.credentialsChanged(credentials) }
        }
    }

    func credentialsRevoked(serviceId: UInt32) {
        DispatchQueue.main.async { [weak self] in
            MainActor.assumeIsolated { self?.store?.credentialsRevoked(serviceId) }
        }
    }

    func libraryChanged() {
        DispatchQueue.main.async { [weak self] in
            MainActor.assumeIsolated {
                guard let store = self?.store else { return }
                Task { await store.loadLibrary() }
            }
        }
    }
}

extension Double {
    func clamped(_ lo: Double, _ hi: Double) -> Double { Swift.min(Swift.max(self, lo), hi) }
}
