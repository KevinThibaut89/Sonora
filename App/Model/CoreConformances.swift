import Foundation

// UniFFI records are Sendable value types already; add Identifiable for SwiftUI lists.
extension RoomGroup: Identifiable {}
extension Player: Identifiable {}
extension LibraryItem: Identifiable {}
extension QueueItem: Identifiable {
    public var id: UInt32 { position }
}

extension RoomGroup {
    var isPlaying: Bool { playback == .playing || playback == .transitioning }

    /// Whether the content is a live stream without a timeline.
    var isLive: Bool { source == .radio || source == .lineIn || source == .tv || (track?.durationSecs ?? 0) == 0 }

    var subtitle: String {
        guard let t = track else { return "Nothing playing" }
        switch source {
        case .tv: return "TV"
        case .lineIn: return "Line-In"
        default:
            var parts: [String] = []
            for p in [t.title, t.artist ?? t.station].compactMap({ $0 }) where !p.isEmpty && !parts.contains(p) { parts.append(p) }
            return parts.joined(separator: " · ")
        }
    }

    var sourceLabel: String? {
        switch source {
        case .radio: track?.station ?? "Radio"
        case .tv: "TV"
        case .lineIn: "Line-In"
        case .stream: "Streaming"
        case .queue: queueLength > 0 ? "Track \(queuePosition) of \(queueLength)" : nil
        case .nothing: nil
        }
    }
}

extension Track {
    var artURL: URL? { artUrl.flatMap(URL.init(string:)) }
}

extension LibraryItem {
    var artURL: URL? { artUrl.flatMap(URL.init(string:)) }
}

extension QueueItem {
    var artURL: URL? { artUrl.flatMap(URL.init(string:)) }
}

extension MediaItem {
    var artURL: URL? { artUrl.flatMap(URL.init(string:)) }
    var symbol: String {
        switch kind {
        case .track: "music.note"
        case .album: "square.stack"
        case .artist: "music.microphone"
        case .playlist: "music.note.list"
        case .station: "antenna.radiowaves.left.and.right"
        case .folder: "folder"
        }
    }
}

enum Format {
    static func time(_ seconds: Double) -> String {
        guard seconds.isFinite, seconds >= 0 else { return "0:00" }
        let s = Int(seconds.rounded(.down))
        return s >= 3600
            ? String(format: "%d:%02d:%02d", s / 3600, (s / 60) % 60, s % 60)
            : String(format: "%d:%02d", s / 60, s % 60)
    }
}

enum RoomIcon {
    /// SF Symbol for a room, from its Sonos room icon, name and speaker model.
    static func symbol(icon: String, name: String, model: String = "", hasTV: Bool = false) -> String {
        let key = (icon + " " + name).lowercased()
        let table: [(String, String)] = [
            ("bath", "shower.fill"), ("bed", "bed.double.fill"), ("kitchen", "fork.knife"),
            ("dining", "fork.knife"), ("office", "desktopcomputer"), ("study", "books.vertical.fill"),
            ("tv", "tv.fill"), ("media", "tv.fill"), ("hobby", "paintpalette.fill"),
            ("garage", "car.fill"), ("garden", "leaf.fill"), ("patio", "sun.max.fill"),
            ("pool", "figure.pool.swim"), ("gym", "dumbbell.fill"), ("kid", "teddybear.fill"),
            ("nursery", "teddybear.fill"), ("hall", "door.left.hand.open"), ("living", "sofa.fill"),
            ("den", "sofa.fill"), ("family", "sofa.fill"),
        ]
        if let hit = table.first(where: { key.contains($0.0) }) { return hit.1 }
        if hasTV || ["beam", "arc", "ray", "playbar", "playbase"].contains(where: model.lowercased().contains) {
            return "tv.fill"
        }
        return "hifispeaker.fill"
    }
}
