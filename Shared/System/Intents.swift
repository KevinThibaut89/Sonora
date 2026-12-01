import AppIntents

// MARK: - Entities

struct RoomEntity: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Room"
    static let defaultQuery = RoomQuery()

    let id: String
    let name: String
    let model: String

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(name)", subtitle: "\(model)", image: .init(systemName: "hifispeaker.fill"))
    }

    init(_ p: Player) {
        id = p.id
        name = p.name
        model = p.model
    }
}

struct RoomQuery: EntityStringQuery {
    @MainActor
    func rooms() async -> [RoomEntity] {
        _ = await SonosStore.shared.waitUntilReady()
        return SonosStore.shared.players.map(RoomEntity.init)
    }

    func entities(for identifiers: [String]) async throws -> [RoomEntity] {
        await rooms().filter { identifiers.contains($0.id) }
    }

    func entities(matching string: String) async throws -> [RoomEntity] {
        await rooms().filter { $0.name.localizedCaseInsensitiveContains(string) }
    }

    func suggestedEntities() async throws -> [RoomEntity] { await rooms() }
}

struct FavoriteEntity: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Sonos Favorite"
    static let defaultQuery = FavoriteQuery()

    let id: String
    let title: String
    let subtitle: String?

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(title)", subtitle: subtitle.map { "\($0)" }, image: .init(systemName: "star.fill"))
    }
}

struct FavoriteQuery: EntityStringQuery {
    @MainActor
    func favorites() async -> [FavoriteEntity] {
        let store = SonosStore.shared
        _ = await store.waitUntilReady()
        if store.favorites.isEmpty { await store.loadLibrary() }
        return store.visibleFavorites.map { FavoriteEntity(id: $0.id, title: $0.title, subtitle: $0.subtitle) }
    }

    func entities(for identifiers: [String]) async throws -> [FavoriteEntity] {
        await favorites().filter { identifiers.contains($0.id) }
    }

    func entities(matching string: String) async throws -> [FavoriteEntity] {
        await favorites().filter { $0.title.localizedCaseInsensitiveContains(string) }
    }

    func suggestedEntities() async throws -> [FavoriteEntity] { await favorites() }
}

// MARK: - Intents

enum SonoraIntentError: Error, CustomLocalizedStringResourceConvertible {
    case noSpeakers
    case failed(String)

    var localizedStringResource: LocalizedStringResource {
        switch self {
        case .noSpeakers: "Sonora couldn't find your Sonos speakers."
        case .failed(let m): "\(m)"
        }
    }
}

@MainActor
private func targetGroup(_ room: RoomEntity?) async throws -> RoomGroup {
    let store = SonosStore.shared
    guard await store.waitUntilReady() else { throw SonoraIntentError.noSpeakers }
    if let room, let g = store.groups.first(where: { $0.memberIds.contains(room.id) }) { return g }
    guard let g = store.selectedGroup else { throw SonoraIntentError.noSpeakers }
    return g
}

@MainActor
private func perform(_ op: (SonosController) async throws -> Void) async throws {
    do { try await op(SonosStore.shared.controller) } catch { throw SonoraIntentError.failed(error.localizedDescription) }
}

struct PlayPauseIntent: AppIntent {
    static let title: LocalizedStringResource = "Play or Pause Sonos"
    static let description = IntentDescription("Toggles playback in a room.")
    @Parameter(title: "Room") var room: RoomEntity?

    @MainActor func perform() async throws -> some IntentResult {
        let g = try await targetGroup(room)
        try await Sonora.perform { try await $0.togglePlayPause(groupId: g.coordinatorId) }
        return .result()
    }
}

struct PauseAllIntent: AppIntent {
    static let title: LocalizedStringResource = "Pause All Rooms"
    static let description = IntentDescription("Pauses every room that is playing.")

    @MainActor func perform() async throws -> some IntentResult {
        let store = SonosStore.shared
        guard await store.waitUntilReady() else { throw SonoraIntentError.noSpeakers }
        for g in store.groups where g.isPlaying {
            try await Sonora.perform { try await $0.pause(groupId: g.coordinatorId) }
        }
        return .result()
    }
}

struct NextTrackIntent: AppIntent {
    static let title: LocalizedStringResource = "Skip to Next Song"
    @Parameter(title: "Room") var room: RoomEntity?

    @MainActor func perform() async throws -> some IntentResult {
        let g = try await targetGroup(room)
        try await Sonora.perform { try await $0.next(groupId: g.coordinatorId) }
        return .result()
    }
}

struct SetVolumeIntent: AppIntent {
    static let title: LocalizedStringResource = "Set Sonos Volume"
    @Parameter(title: "Volume", inclusiveRange: (0, 100)) var volume: Int
    @Parameter(title: "Room") var room: RoomEntity?

    static var parameterSummary: some ParameterSummary {
        Summary("Set volume to \(\.$volume) in \(\.$room)")
    }

    @MainActor func perform() async throws -> some IntentResult {
        let g = try await targetGroup(room)
        SonosStore.shared.setVolume(g, Double(volume))
        try? await Task.sleep(for: .milliseconds(300)) // let the coalesced write go out
        return .result()
    }
}

struct PlayFavoriteIntent: AppIntent {
    static let title: LocalizedStringResource = "Play Sonos Favorite"
    static let description = IntentDescription("Plays one of your Sonos Favorites in a room.")
    @Parameter(title: "Favorite") var favorite: FavoriteEntity
    @Parameter(title: "Room") var room: RoomEntity?

    static var parameterSummary: some ParameterSummary {
        Summary("Play \(\.$favorite) in \(\.$room)")
    }

    @MainActor func perform() async throws -> some IntentResult {
        let g = try await targetGroup(room)
        let fid = favorite.id
        try await Sonora.perform { try await $0.playItem(groupId: g.coordinatorId, itemId: fid, action: .replaceQueue) }
        return .result()
    }
}

struct GroupAllIntent: AppIntent {
    static let title: LocalizedStringResource = "Group All Rooms"
    static let description = IntentDescription("Makes every room play the same music.")
    @Parameter(title: "Play From") var room: RoomEntity?

    @MainActor func perform() async throws -> some IntentResult {
        let g = try await targetGroup(room)
        let all = SonosStore.shared.players.map(\.id)
        try await Sonora.perform { try await $0.setGroupMembers(groupId: g.coordinatorId, memberIds: all) }
        return .result()
    }
}

struct SonoraShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: PlayPauseIntent(), phrases: ["Play or pause \(.applicationName)", "Toggle \(.applicationName)"],
                    shortTitle: "Play/Pause", systemImageName: "playpause.fill")
        AppShortcut(intent: PauseAllIntent(), phrases: ["Pause everything in \(.applicationName)", "Stop all music with \(.applicationName)"],
                    shortTitle: "Pause All", systemImageName: "pause.circle.fill")
        AppShortcut(intent: NextTrackIntent(), phrases: ["Next song in \(.applicationName)", "Skip song with \(.applicationName)"],
                    shortTitle: "Next Song", systemImageName: "forward.fill")
        AppShortcut(intent: PlayFavoriteIntent(), phrases: ["Play a favorite in \(.applicationName)", "Play \(\.$favorite) in \(.applicationName)"],
                    shortTitle: "Play Favorite", systemImageName: "star.fill")
        AppShortcut(intent: SetVolumeIntent(), phrases: ["Set \(.applicationName) volume"],
                    shortTitle: "Set Volume", systemImageName: "speaker.wave.2.fill")
        AppShortcut(intent: GroupAllIntent(), phrases: ["Group all rooms in \(.applicationName)", "Party mode in \(.applicationName)"],
                    shortTitle: "Group All", systemImageName: "hifispeaker.2.fill")
    }
}
