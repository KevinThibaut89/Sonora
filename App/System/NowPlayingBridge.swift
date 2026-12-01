import AppKit
import MediaPlayer

/// Publishes the selected room to Control Center's Now Playing and routes media keys
/// (play/pause, next, previous, scrubbing) to it.
@MainActor
final class NowPlayingBridge {
    private let store: SonosStore
    private var artworkURL: URL?
    private var artwork: MPMediaItemArtwork?

    init(store: SonosStore) {
        self.store = store
        Self.registerCommands()
    }

    /// Handlers may be invoked off the main thread, so they're registered from a nonisolated context.
    private nonisolated static func registerCommands() {
        let cc = MPRemoteCommandCenter.shared()
        cc.togglePlayPauseCommand.addTarget { _ in Self.onMain { $0.togglePlayPause() } }
        cc.playCommand.addTarget { _ in Self.onMain { $0.play() } }
        cc.pauseCommand.addTarget { _ in Self.onMain { $0.pause() } }
        cc.stopCommand.addTarget { _ in Self.onMain { $0.pause() } }
        cc.nextTrackCommand.addTarget { _ in Self.onMain { $0.next() } }
        cc.previousTrackCommand.addTarget { _ in Self.onMain { $0.previous() } }
        cc.changePlaybackPositionCommand.addTarget { event in
            guard let e = event as? MPChangePlaybackPositionCommandEvent else { return .commandFailed }
            let t = e.positionTime
            return Self.onMain { s in if let g = s.selectedGroup { s.seek(g, to: t) } }
        }
    }

    /// MediaPlayer calls the artwork handler on its own queue, so it must not be main-actor isolated.
    private nonisolated static func makeArtwork(_ box: ImageBox) -> MPMediaItemArtwork {
        MPMediaItemArtwork(boundsSize: box.image.size) { @Sendable _ in box.image }
    }

    private nonisolated static func onMain(_ body: @escaping @MainActor (SonosStore) -> Void) -> MPRemoteCommandHandlerStatus {
        Task { @MainActor in body(SonosStore.shared) }
        return .success
    }

    func update(_ g: RoomGroup?) {
        let center = MPNowPlayingInfoCenter.default()
        guard let g, let track = g.track else {
            center.nowPlayingInfo = nil
            center.playbackState = .stopped
            return
        }
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: track.title,
            MPMediaItemPropertyArtist: track.artist ?? track.station ?? g.name,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: store.elapsed(g),
            MPNowPlayingInfoPropertyPlaybackRate: g.playback == .playing ? 1.0 : 0.0,
            MPNowPlayingInfoPropertyIsLiveStream: g.isLive,
            MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
        ]
        if let album = track.album { info[MPMediaItemPropertyAlbumTitle] = album }
        if track.durationSecs > 0 { info[MPMediaItemPropertyPlaybackDuration] = Double(track.durationSecs) }
        if let artwork, artworkURL == track.artURL { info[MPMediaItemPropertyArtwork] = artwork }
        center.nowPlayingInfo = info
        center.playbackState = switch g.playback {
        case .playing, .transitioning: .playing
        case .paused: .paused
        case .stopped: .stopped
        }
        let cc = MPRemoteCommandCenter.shared()
        cc.nextTrackCommand.isEnabled = g.canSkip
        cc.changePlaybackPositionCommand.isEnabled = g.canSeek && !g.isLive

        if let url = track.artURL, url != artworkURL {
            artworkURL = url
            artwork = nil
            Task {
                guard let box = await ArtworkLoader.shared.image(for: url), self.artworkURL == url else { return }
                self.artwork = Self.makeArtwork(box)
                self.update(self.store.selectedGroup)
            }
        }
    }
}
