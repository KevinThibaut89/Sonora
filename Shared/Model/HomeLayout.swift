import Foundation

/// The sections of the Home screen.
enum HomeSection: String, Codable, CaseIterable, Identifiable, Sendable {
    case music, radio, playlists, inputs

    var id: String { rawValue }

    var title: String {
        switch self {
        case .music: "Playlists & Albums"
        case .radio: "Radio"
        case .playlists: "Sonos Playlists"
        case .inputs: "Inputs"
        }
    }
}

/// How the user arranged Home: section order, hidden sections and tile order. Kept on this
/// device; ids that no longer exist are ignored, new items go after the arranged ones.
struct HomeLayout: Codable, Equatable, Sendable {
    var order: [HomeSection] = HomeSection.allCases
    var hidden: Set<HomeSection> = []
    var tiles: [String: [String]] = [:]

    private static let key = "homeLayout"

    static func load() -> HomeLayout {
        guard let data = UserDefaults.standard.data(forKey: key),
              let layout = try? JSONDecoder().decode(HomeLayout.self, from: data) else { return HomeLayout() }
        return layout
    }

    func save() {
        if let data = try? JSONEncoder().encode(self) { UserDefaults.standard.set(data, forKey: Self.key) }
    }

    /// Every section, in the user's order (sections added in later versions go last).
    var sections: [HomeSection] {
        order.filter { HomeSection.allCases.contains($0) } + HomeSection.allCases.filter { !order.contains($0) }
    }

    func arranged<T>(_ items: [T], in section: HomeSection, id: (T) -> String) -> [T] {
        guard let saved = tiles[section.rawValue], !saved.isEmpty else { return items }
        let rank = Dictionary(saved.enumerated().map { ($1, $0) }, uniquingKeysWith: { a, _ in a })
        // Stable: arranged items first by saved rank, then the rest in Sonos order.
        return items.enumerated()
            .sorted { a, b in
                switch (rank[id(a.element)], rank[id(b.element)]) {
                case let (x?, y?): x < y
                case (_?, nil): true
                case (nil, _?): false
                default: a.offset < b.offset
                }
            }
            .map(\.element)
    }

    mutating func move(_ section: HomeSection, by delta: Int) {
        var s = sections
        guard let i = s.firstIndex(of: section) else { return }
        let j = max(0, min(s.count - 1, i + delta))
        guard i != j else { return }
        s.swapAt(i, j)
        order = s
    }

    mutating func toggleHidden(_ section: HomeSection) {
        if hidden.contains(section) { hidden.remove(section) } else { hidden.insert(section) }
    }

    /// Moves `id` in front of `target` (or to the end when `target` is nil); `current` is the
    /// section's tiles as currently shown.
    mutating func moveTile(_ id: String, before target: String?, in section: HomeSection, current: [String]) {
        guard id != target else { return }
        var ids = current.filter { $0 != id }
        if let target, let i = ids.firstIndex(of: target) { ids.insert(id, at: i) } else { ids.append(id) }
        tiles[section.rawValue] = ids
    }
}

/// Sidebar destinations (Mac, iPad) and the Library tab's pages (iPhone).
enum LibraryPage: String, CaseIterable, Identifiable, Hashable, Sendable {
    case home, playlists, artists, albums, songs

    var id: String { rawValue }

    var title: String {
        switch self {
        case .home: "Home"
        case .playlists: "Playlists"
        case .artists: "Artists"
        case .albums: "Albums"
        case .songs: "Songs"
        }
    }

    var symbol: String {
        switch self {
        case .home: "house"
        case .playlists: "music.note.list"
        case .artists: "music.microphone"
        case .albums: "square.stack"
        case .songs: "music.note"
        }
    }

    static let library: [LibraryPage] = [.playlists, .artists, .albums, .songs]
}
