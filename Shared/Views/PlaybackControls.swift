import SwiftUI

/// Shuffle · previous · play/pause · next · repeat, as morphing Liquid Glass buttons.
struct TransportBar: View {
    @Environment(SonosStore.self) private var store
    let group: RoomGroup
    var compact = false
    /// Show shuffle/repeat even when compact (the bottom player bar does).
    var showModes: Bool? = nil

    @Namespace private var glass

    var body: some View {
        let big: CGFloat = compact ? 44 : 64
        let small: CGFloat = compact ? 32 : 44
        let modes = showModes ?? !compact
        GlassEffectContainer(spacing: compact ? 10 : 16) {
            HStack(spacing: compact ? 10 : 16) {
                if modes {
                    toggleButton("shuffle", active: group.shuffle, enabled: group.source == .queue) { store.toggleShuffle(group) }
                        .glassEffectID("shuffle", in: glass)
                }
                circleButton("backward.fill", size: small, enabled: group.canSkip || group.canSeek) { store.previous(group) }
                    .glassEffectID("prev", in: glass)
                    .help("Previous")
                Button { store.togglePlayPause(group) } label: {
                    Image(systemName: group.isPlaying ? (group.isLive ? "stop.fill" : "pause.fill") : "play.fill")
                        .contentTransition(.symbolEffect(.replace.magic(fallback: .downUp)))
                        .font(.system(size: big * 0.38, weight: .semibold))
                        .frame(width: big, height: big)
                        .contentShape(Circle())
                }
                .buttonStyle(.plain)
                .glassEffect(Theme.glass.tint(.white.opacity(0.18)).interactive(), in: .circle)
                .glassEffectID("play", in: glass)
                .keyboardShortcut(.space, modifiers: [])
                .help(group.isPlaying ? "Pause" : "Play")
                circleButton("forward.fill", size: small, enabled: group.canSkip) { store.next(group) }
                    .glassEffectID("next", in: glass)
                    .help("Next")
                if modes {
                    toggleButton(group.repeat == .one ? "repeat.1" : "repeat", active: group.repeat != .off, enabled: group.source == .queue) { store.cycleRepeat(group) }
                        .glassEffectID("repeat", in: glass)
                }
            }
        }
    }

    private func circleButton(_ symbol: String, size: CGFloat, enabled: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: size * 0.36, weight: .semibold))
                .frame(width: size, height: size)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .glassEffect(Theme.glass.interactive(), in: .circle)
        .disabled(!enabled)
        .opacity(enabled ? 1 : 0.4)
    }

    private func toggleButton(_ symbol: String, active: Bool, enabled: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .contentTransition(.symbolEffect(.replace))
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(active ? Theme.accent : .primary.opacity(0.75))
                .frame(width: compact ? 30 : 36, height: compact ? 30 : 36)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .glassEffect(active ? .regular.tint(Theme.accent.opacity(0.25)).interactive() : .regular.interactive(), in: .circle)
        .disabled(!enabled)
        .opacity(enabled ? 1 : 0.35)
    }
}

/// Track position with live interpolation; shows a LIVE pill for streams.
struct Scrubber: View {
    @Environment(SonosStore.self) private var store
    let group: RoomGroup
    var tint: Color = .primary

    @State private var dragValue: Double = 0
    @State private var dragging = false

    var body: some View {
        let duration = Double(group.track?.durationSecs ?? 0)
        if group.isLive || duration <= 0 {
            HStack {
                Spacer()
                Label("LIVE", systemImage: "dot.radiowaves.left.and.right")
                    .font(.caption.weight(.bold))
                    .padding(.horizontal, 10).padding(.vertical, 4)
                    .glassEffect(Theme.glass.tint(.red.opacity(0.35)), in: .capsule)
                    .symbolEffect(.variableColor.iterative, isActive: group.isPlaying)
                Spacer()
            }
            .frame(height: 38)
        } else {
            TimelineView(.periodic(from: .now, by: 0.5)) { ctx in
                let elapsed = store.elapsed(group, at: ctx.date)
                VStack(spacing: 2) {
                    GlassSlider(
                        value: Binding(
                            get: { dragging ? dragValue : elapsed / duration },
                            set: { dragValue = $0 }
                        ),
                        tint: tint
                    ) { editing in
                        if editing {
                            dragValue = elapsed / duration
                            dragging = true
                        } else {
                            store.seek(group, to: dragValue * duration)
                            dragging = false
                        }
                    }
                    .disabled(!group.canSeek)
                    HStack {
                        Text(Format.time(dragging ? dragValue * duration : elapsed))
                        Spacer()
                        Text("-" + Format.time(duration - (dragging ? dragValue * duration : elapsed)))
                    }
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(tint.opacity(0.6))
                }
            }
        }
    }
}

/// Mute button + group volume slider + readout. Clicking the bar (without dragging) opens
/// every room's volume and sound settings.
struct GroupVolumeControl: View {
    @Environment(SonosStore.self) private var store
    let group: RoomGroup
    var tint: Color = .primary
    @State private var showRooms = false

    var body: some View {
        HStack(spacing: 10) {
            Button { store.toggleMute(group) } label: {
                Image(systemName: group.muted ? "speaker.slash.fill" : "speaker.wave.\(min(3, max(1, Int(group.volume) / 34 + 1))).fill")
                    .contentTransition(.symbolEffect(.replace))
                    .frame(width: 22)
            }
            .buttonStyle(.plain)
            .help(group.muted ? "Unmute" : "Mute")
            VolumeSlider(volume: group.volume, muted: group.muted, tint: tint, onTap: { showRooms = true }) { store.setVolume(group, $0) }
                .help("Drag to change the volume · click for each room")
                .popover(isPresented: $showRooms, arrowEdge: .top) {
                    RoomVolumesPopover(group: group)
                }
            Text("\(group.volume)")
                .font(.callout.monospacedDigit())
                .foregroundStyle(tint.opacity(0.6))
                .frame(width: 26, alignment: .trailing)
                .contentTransition(.numericText(value: Double(group.volume)))
                .animation(.snappy, value: group.volume)
        }
        .foregroundStyle(tint)
    }
}

/// Per-room volume sliders for a group with several speakers.
struct MemberVolumes: View {
    @Environment(SonosStore.self) private var store
    let group: RoomGroup

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(store.members(of: group)) { p in
                VStack(alignment: .leading, spacing: 2) {
                    HStack {
                        Label(p.name, systemImage: store.symbol(for: p))
                            .font(.callout)
                        Spacer()
                        Button { store.setMute(p, !p.muted) } label: {
                            Image(systemName: p.muted ? "speaker.slash.fill" : "speaker.fill")
                                .foregroundStyle(p.muted ? .secondary : .primary)
                        }
                        .buttonStyle(.plain)
                        Text("\(p.volume)").font(.caption.monospacedDigit()).foregroundStyle(.secondary).frame(width: 24, alignment: .trailing)
                    }
                    VolumeSlider(volume: p.volume, muted: p.muted) { store.setVolume(p, $0) }
                }
            }
        }
    }
}

/// Spotify-style single-line scrubber: elapsed · bar · remaining (or a LIVE pill).
struct InlineScrubber: View {
    @Environment(SonosStore.self) private var store
    let group: RoomGroup

    @State private var dragValue: Double = 0
    @State private var dragging = false

    var body: some View {
        let duration = Double(group.track?.durationSecs ?? 0)
        if group.isLive || duration <= 0 {
            Label("LIVE", systemImage: "dot.radiowaves.left.and.right")
                .font(.caption2.weight(.bold))
                .padding(.horizontal, 8).padding(.vertical, 2)
                .glassEffect(Theme.glass.tint(.red.opacity(0.35)), in: .capsule)
                .symbolEffect(.variableColor.iterative, isActive: group.isPlaying)
                .frame(height: 22)
        } else {
            TimelineView(.periodic(from: .now, by: 0.5)) { ctx in
                let elapsed = store.elapsed(group, at: ctx.date)
                let shown = dragging ? dragValue * duration : elapsed
                HStack(spacing: 10) {
                    Text(Format.time(shown)).frame(width: 44, alignment: .trailing)
                    GlassSlider(
                        value: Binding(get: { dragging ? dragValue : elapsed / duration }, set: { dragValue = $0 })
                    ) { editing in
                        if editing {
                            dragValue = elapsed / duration
                            dragging = true
                        } else {
                            store.seek(group, to: dragValue * duration)
                            dragging = false
                        }
                    }
                    .disabled(!group.canSeek)
                    Text("-" + Format.time(duration - shown)).frame(width: 44, alignment: .leading)
                }
                .font(.caption2.monospacedDigit())
                .foregroundStyle(.secondary)
            }
        }
    }
}
