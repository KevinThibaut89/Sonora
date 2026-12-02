import SwiftUI

/// The always-visible player along the bottom of the window.
struct PlayerBar: View {
    @Environment(SonosStore.self) private var store
    @Binding var expanded: Bool

    @State private var showRooms = Debug.flag("SONORA_DEBUG_ROOMS")
    @State private var showClock = false
    @State private var showVolumes = false
    @State private var hoveringArt = false
    @State private var width: CGFloat = 1200

    /// Wide: three columns with full transport. Compact: one tidy row, progress as a line on top.
    private var wide: Bool { width >= 1050 }
    private var showsRoomName: Bool { width >= 760 }

    var body: some View {
        if let g = store.selectedGroup {
            // Transport is pinned to the exact center; each side gets at most half of what's left,
            // so long titles or room names truncate instead of pushing the controls off-center.
            let centerWidth: CGFloat = wide ? 460 : 140
            let side = max(60, (width - 28 - centerWidth) / 2 - 14)
            ZStack {
                HStack(spacing: 0) {
                    nowPlaying(g)
                        .frame(maxWidth: side, alignment: .leading)
                    Spacer(minLength: 0)
                    controls(g)
                        .fixedSize()
                        .frame(maxWidth: side, alignment: .trailing)
                }
                Group {
                    if wide {
                        VStack(spacing: 4) {
                            TransportBar(group: g, compact: true, showModes: true)
                            InlineScrubber(group: g)
                        }
                    } else {
                        TransportBar(group: g, compact: true, showModes: false)
                    }
                }
                .frame(width: centerWidth)
            }
            .padding(.horizontal, 14)
            .frame(height: 96)
            .overlay(alignment: .top) {
                if !wide {
                    ProgressLine(group: g)
                        .padding(.horizontal, 18)
                        .padding(.top, 4)
                }
            }
            .frame(maxWidth: .infinity)
            .glassEffect(Theme.glass, in: .rect(cornerRadius: 22, style: .continuous))
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
            .animation(.smooth(duration: 0.25), value: wide)
        }
    }

    private func sourceSymbol(_ g: RoomGroup) -> String {
        switch g.source {
        case .radio: "antenna.radiowaves.left.and.right"
        case .tv: "tv"
        case .lineIn: "cable.connector"
        default: "music.note"
        }
    }

    private func nowPlaying(_ g: RoomGroup) -> some View {
        HStack(spacing: 12) {
            Button { withAnimation(.spring(duration: 0.45, bounce: 0.15)) { expanded.toggle() } } label: {
                ArtworkView(url: g.track?.artURL, placeholderSymbol: sourceSymbol(g), cornerRadius: 10,
                            placeholderSeed: g.track?.station ?? g.track?.title)
                    .frame(width: 60, height: 60)
                    .overlay(alignment: .topTrailing) {
                        Image(systemName: expanded ? "chevron.down" : "chevron.up")
                            .font(.system(size: 9, weight: .bold))
                            .padding(5)
                            .glassEffect(Theme.glass, in: .circle)
                            .padding(3)
                            .opacity(hoveringArt ? 1 : 0)
                    }
                    .shadow(color: .black.opacity(0.25), radius: 6, y: 3)
            }
            .buttonStyle(.plain)
            .onHover { hoveringArt = $0 }
            .help(expanded ? "Hide Now Playing" : "Show Now Playing")

            VStack(alignment: .leading, spacing: 2) {
                Text(g.track?.title ?? "Nothing Playing").font(.headline).lineLimit(1)
                if let sub = g.track?.artist ?? g.track?.station, sub != g.track?.title {
                    Text(sub).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                }
                if let from = g.playingFrom {
                    PlayingFromLabel(from: from).font(.caption).foregroundStyle(.tertiary)
                }
            }
            .animation(.smooth, value: g.track?.title)
        }
    }

    private func controls(_ g: RoomGroup) -> some View {
        HStack(spacing: 8) {
            Button { showRooms.toggle() } label: {
                HStack(spacing: 7) {
                    Image(systemName: "hifispeaker.fill").font(.caption)
                    if showsRoomName {
                        let limit = wide ? 24 : 14
                        Text(g.name.count > limit ? g.name.prefix(limit - 1) + "…" : g.name).lineLimit(1)
                    }
                    Image(systemName: "chevron.up.chevron.down").font(.system(size: 9, weight: .semibold)).foregroundStyle(.secondary)
                }
                .font(.callout.weight(.medium))
                .padding(.horizontal, 12)
                .frame(height: 30)
                .fixedSize()
            }
            .buttonStyle(.plain)
            .glassEffect(showRooms ? .regular.tint(Theme.accent.opacity(0.25)).interactive() : .regular.interactive(), in: .capsule)
            .help("Choose rooms")
            .popover(isPresented: $showRooms, arrowEdge: .top) { RoomList(onPick: { showRooms = false }) }
            barButton(g.sleepTimerRemainingSecs == nil ? "timer" : "moon.zzz.fill", active: showClock || g.sleepTimerRemainingSecs != nil,
                      help: g.sleepTimerRemainingSecs.map { "Sleep in \(Format.time(Double($0)))" } ?? "Sleep timer & alarms") {
                showClock.toggle()
            }
            .popover(isPresented: $showClock, arrowEdge: .top) { TimerAlarmsPopover(group: g) }
            if !wide {
                barButton(g.muted ? "speaker.slash.fill" : "speaker.wave.2.fill", active: showVolumes, help: "Volume") {
                    showVolumes.toggle()
                }
                .popover(isPresented: $showVolumes, arrowEdge: .top) { RoomVolumesPopover(group: g, showGroupVolume: true) }
            } else {
                GroupVolumeControl(group: g)
                    .frame(width: 170)
                    .padding(.leading, 4)
            }
        }
    }

    private func barButton(_ symbol: String, active: Bool, help: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .contentTransition(.symbolEffect(.replace))
                .frame(width: 30, height: 30)
        }
        .buttonStyle(.plain)
        .foregroundStyle(active ? Theme.accent : .primary)
        .glassEffect(active ? .regular.tint(Theme.accent.opacity(0.25)).interactive() : .regular.interactive(), in: .circle)
        .help(help)
    }
}

/// Slim, draggable progress line for the compact player bar (times appear on hover).
struct ProgressLine: View {
    @Environment(SonosStore.self) private var store
    let group: RoomGroup
    @State private var dragValue: Double = 0
    @State private var dragging = false

    var body: some View {
        let duration = Double(group.track?.durationSecs ?? 0)
        if group.isLive || duration <= 0 {
            Color.clear.frame(height: 10)
        } else {
            TimelineView(.periodic(from: .now, by: 0.5)) { ctx in
                let elapsed = store.elapsed(group, at: ctx.date)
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
                .frame(height: 10)
                .scaleEffect(y: 0.6)
                .disabled(!group.canSeek)
                .help("\(Format.time(elapsed)) of \(Format.time(duration))")
            }
        }
    }
}
