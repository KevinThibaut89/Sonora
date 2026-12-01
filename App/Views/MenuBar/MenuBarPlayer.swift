import SwiftUI

struct MenuBarLabel: View {
    @Environment(SonosStore.self) private var store

    var body: some View {
        Image(systemName: store.isAnythingPlaying ? "hifispeaker.fill" : "hifispeaker")
            .accessibilityLabel("Sonora")
    }
}

/// Menu bar popup: what's playing, then every room with its volume.
struct MenuBarPlayer: View {
    @Environment(SonosStore.self) private var store
    @Environment(\.openWindow) private var openWindow
    @State private var editingGroup: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            if let g = store.selectedGroup, store.isConnected {
                header(g)
                HStack { Spacer(); TransportBar(group: g, compact: true, showModes: false); Spacer() }
                Divider()
                // A scroll view inside a menu bar popup collapses to zero height, so only scroll
                // when there are more rooms than fit comfortably.
                let cards = VStack(spacing: 8) { ForEach(store.groups) { roomCard($0) } }
                if store.groups.count <= 6 {
                    cards
                } else {
                    ScrollView { cards.overlayScrollers() }.frame(height: 460)
                }
            } else {
                HStack(spacing: 10) {
                    ProgressView().controlSize(.small)
                    Text(store.household.status == .unreachable ? "Can't reach your speakers" : "Looking for speakers…")
                        .foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, minHeight: 80)
            }
            Divider()
            footer
        }
        .padding(14)
        .frame(width: 340)
        .onAppear { if Debug.flag("SONORA_DEBUG_CHECKLIST") { editingGroup = store.selectedGroup?.coordinatorId } }
    }

    private func header(_ g: RoomGroup) -> some View {
        HStack(spacing: 12) {
            ArtworkView(url: g.track?.artURL, placeholderSymbol: store.symbol(for: g), cornerRadius: 10)
                .frame(width: 56, height: 56)
                .shadow(color: .black.opacity(0.2), radius: 6, y: 3)
            VStack(alignment: .leading, spacing: 2) {
                Text(g.track?.title ?? "Nothing Playing").font(.headline).lineLimit(1)
                if let a = g.track?.artist ?? g.track?.station, a != g.track?.title {
                    Text(a).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                }
                Text(g.name).font(.caption).foregroundStyle(.tertiary).lineLimit(1)
            }
            Spacer(minLength: 0)
        }
    }

    /// A room (or group): tap to control it; group volume, plus each member when grouped.
    private func roomCard(_ g: RoomGroup) -> some View {
        let selected = g.coordinatorId == store.selectedGroup?.coordinatorId
        return VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 8) {
                Image(systemName: g.isPlaying ? "waveform" : store.symbol(for: g))
                    .symbolEffect(.variableColor.iterative, isActive: g.playback == .playing)
                    .foregroundStyle(g.isPlaying ? Theme.accent : .secondary)
                    .frame(width: 18)
                VStack(alignment: .leading, spacing: 0) {
                    Text(g.name).font(.callout.weight(.semibold)).lineLimit(1)
                    if g.track != nil {
                        Text(g.subtitle).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                    }
                }
                Spacer()
                groupMenu(g)
                Button { store.togglePlayPause(g) } label: {
                    Image(systemName: g.isPlaying ? "pause.fill" : "play.fill").frame(width: 22, height: 22)
                }
                .buttonStyle(.plain)
                .disabled(g.track == nil)
            }
            HStack(spacing: 8) {
                Button { store.toggleMute(g) } label: {
                    Image(systemName: g.muted ? "speaker.slash.fill" : "speaker.fill").font(.caption).frame(width: 18)
                }
                .buttonStyle(.plain)
                VolumeSlider(volume: g.volume, muted: g.muted) { store.setVolume(g, $0) }
                Text("\(g.volume)").font(.caption.monospacedDigit()).foregroundStyle(.secondary).frame(width: 24, alignment: .trailing)
            }
            if editingGroup == g.coordinatorId {
                speakerChecklist(g)
                    .transition(.opacity.combined(with: .move(edge: .top)))
            } else if g.memberIds.count > 1 {
                ForEach(store.members(of: g)) { p in
                    HStack(spacing: 8) {
                        Button { store.remove(p, from: g) } label: {
                            Image(systemName: "xmark.circle.fill").font(.caption).foregroundStyle(.tertiary)
                        }
                        .buttonStyle(.plain)
                        .help("Remove \(p.name) from this group")
                        Text(p.name).font(.caption).foregroundStyle(.secondary).frame(width: 74, alignment: .leading).lineLimit(1)
                        VolumeSlider(volume: p.volume, muted: p.muted) { store.setVolume(p, $0) }
                        Text("\(p.volume)").font(.caption2.monospacedDigit()).foregroundStyle(.tertiary).frame(width: 24, alignment: .trailing)
                    }
                    .padding(.leading, 8)
                }
            }
        }
        .padding(10)
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(selected ? Theme.accent.opacity(0.14) : .white.opacity(0.04)))
        .contentShape(.rect(cornerRadius: 12))
        .onTapGesture { withAnimation(.smooth) { store.select(g) } }
    }

    /// Opens the speaker checklist for one card.
    private func groupMenu(_ g: RoomGroup) -> some View {
        let open = editingGroup == g.coordinatorId
        return Button {
            withAnimation(.snappy) { editingGroup = open ? nil : g.coordinatorId }
        } label: {
            Image(systemName: g.memberIds.count > 1 ? "link.circle.fill" : "link.circle")
                .foregroundStyle(g.memberIds.count > 1 || open ? Theme.accent : .secondary)
        }
        .buttonStyle(.plain)
        .help(open ? "Done" : "Choose speakers for \(g.name)")
    }

    /// Checkboxes for every speaker: ticked ones play this group's music. Changes apply at once.
    private func speakerChecklist(_ g: RoomGroup) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Play in").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
            SpeakerChecklist(group: g)
            HStack {
                Button("Select All") { store.groupAll(into: g) }
                .disabled(g.memberIds.count == store.players.count)
                Button("Ungroup") { store.ungroupAll(g) }
                .disabled(g.memberIds.count < 2)
                Spacer()
                Button("Done") { withAnimation(.snappy) { editingGroup = nil } }
                    .keyboardShortcut(.defaultAction)
            }
            .buttonStyle(.glass)
            .controlSize(.small)
            .padding(.top, 4)
        }
        .padding(10)
        .background(.white.opacity(0.06), in: .rect(cornerRadius: 10, style: .continuous))
    }

    private var footer: some View {
        HStack {
            Button("Open Sonora") {
                openWindow(id: "main")
                NSApp.activate()
            }
            .buttonStyle(.glass)
            Spacer()
            SettingsLink { Image(systemName: "gearshape") }
                .buttonStyle(.glass)
                .help("Settings")
            Button { NSApp.terminate(nil) } label: { Image(systemName: "power") }
                .buttonStyle(.glass)
                .help("Quit Sonora")
        }
        .controlSize(.small)
    }
}
