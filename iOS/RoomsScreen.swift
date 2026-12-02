import SwiftUI

/// Every room as a card: what's playing, play/pause, volume, and (for groups) each member.
/// "Speakers" opens the checklist for grouping.
struct RoomsScreen: View {
    @Environment(SonosStore.self) private var store
    let onOpen: () -> Void
    @State private var editing: RoomGroup?

    var body: some View {
        ScrollView {
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 320), spacing: 14)], spacing: 14) {
                ForEach(store.groups) { card($0) }
            }
            .padding(16)
            if !store.household.offline.isEmpty {
                VStack(alignment: .leading, spacing: 8) {
                    ForEach(store.household.offline, id: \.id) { p in
                        Label("\(p.name) · not responding", systemImage: "wifi.slash").foregroundStyle(.secondary)
                    }
                }
                .padding(.horizontal, 20)
            }
        }
        .background(ScreenBackdrop())
        .navigationTitle("Rooms")
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button("Pause All") { store.pauseAll() }.disabled(!store.isAnythingPlaying)
            }
        }
        .sheet(item: $editing) { g in
            NavigationStack {
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        Text("Play \(g.track?.title ?? "this") in").font(.headline)
                        SpeakerChecklist(group: g)
                        HStack {
                            Button("Select All") { store.groupAll(into: g) }
                            Button("Ungroup") { store.ungroupAll(g) }.disabled(g.memberIds.count < 2)
                        }
                        .buttonStyle(.glass)
                    }
                    .padding(20)
                }
                .navigationTitle(g.name)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { editing = nil } } }
            }
            .presentationDetents([.medium, .large])
        }
    }

    private func card(_ g: RoomGroup) -> some View {
        let selected = g.coordinatorId == store.selectedGroup?.coordinatorId
        // Keep the sheet on the live group (its id changes when membership changes).
        let live = { store.groups.first { $0.coordinatorId == g.coordinatorId } ?? g }
        return VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 12) {
                ArtworkView(url: g.track?.artURL, placeholderSymbol: store.symbol(for: g), cornerRadius: 8,
                            placeholderSeed: g.track == nil ? nil : (g.track?.station ?? g.track?.title))
                    .frame(width: 52, height: 52)
                VStack(alignment: .leading, spacing: 2) {
                    Text(g.name).font(.headline).lineLimit(1)
                    Text(g.track == nil ? "Idle" : g.subtitle).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                }
                Spacer(minLength: 0)
                Button { store.togglePlayPause(g) } label: {
                    Image(systemName: g.isPlaying ? "pause.fill" : "play.fill").font(.title3).frame(width: 44, height: 44)
                }
                .buttonStyle(.plain)
                .glassEffect(Theme.glass.interactive(), in: .circle)
                .disabled(g.track == nil)
            }
            .contentShape(Rectangle())
            .onTapGesture {
                store.select(g)
                onOpen()
            }
            HStack(spacing: 10) {
                Button { store.toggleMute(g) } label: {
                    Image(systemName: g.muted ? "speaker.slash.fill" : "speaker.wave.2.fill").frame(width: 24)
                }
                .buttonStyle(.plain)
                VolumeSlider(volume: g.volume, muted: g.muted) { store.setVolume(g, $0) }
                Text("\(g.volume)").font(.caption.monospacedDigit()).foregroundStyle(.secondary).frame(width: 26, alignment: .trailing)
            }
            if g.memberIds.count > 1 {
                ForEach(store.members(of: g)) { p in
                    HStack(spacing: 10) {
                        Text(p.name).font(.caption).foregroundStyle(.secondary).frame(width: 90, alignment: .leading).lineLimit(1)
                        VolumeSlider(volume: p.volume, muted: p.muted) { store.setVolume(p, $0) }
                        Text("\(p.volume)").font(.caption2.monospacedDigit()).foregroundStyle(.tertiary).frame(width: 26, alignment: .trailing)
                    }
                    .padding(.leading, 34)
                }
            }
            Button { editing = live() } label: {
                Label(g.memberIds.count > 1 ? "Speakers (\(g.memberIds.count))" : "Group with other rooms", systemImage: "link")
                    .font(.subheadline)
            }
            .buttonStyle(.plain)
            .foregroundStyle(Theme.accent)
        }
        .padding(16)
        .glassEffect(selected ? .regular.tint(Theme.accent.opacity(0.18)) : .regular, in: .rect(cornerRadius: 22, style: .continuous))
    }
}
