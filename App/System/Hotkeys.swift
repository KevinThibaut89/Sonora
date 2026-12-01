import KeyboardShortcuts

extension KeyboardShortcuts.Name {
    static let playPause = Self("playPause", default: .init(.space, modifiers: [.control, .option, .command]))
    static let nextTrack = Self("nextTrack", default: .init(.rightArrow, modifiers: [.control, .option, .command]))
    static let previousTrack = Self("previousTrack", default: .init(.leftArrow, modifiers: [.control, .option, .command]))
    static let volumeUp = Self("volumeUp", default: .init(.upArrow, modifiers: [.control, .option, .command]))
    static let volumeDown = Self("volumeDown", default: .init(.downArrow, modifiers: [.control, .option, .command]))
    static let toggleMute = Self("toggleMute")
}

/// System-wide shortcuts, configurable in Settings.
@MainActor
enum Hotkeys {
    static func install(_ store: SonosStore) {
        KeyboardShortcuts.onKeyUp(for: .playPause) { store.togglePlayPause() }
        KeyboardShortcuts.onKeyUp(for: .nextTrack) { store.next() }
        KeyboardShortcuts.onKeyUp(for: .previousTrack) { store.previous() }
        KeyboardShortcuts.onKeyDown(for: .volumeUp) { store.adjustVolume(by: 3) }
        KeyboardShortcuts.onKeyDown(for: .volumeDown) { store.adjustVolume(by: -3) }
        KeyboardShortcuts.onKeyUp(for: .toggleMute) { store.toggleMute() }
    }
}
