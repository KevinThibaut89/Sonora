import SwiftUI

/// Every speaker with a checkbox: ticked ones play `group`'s music. Changes apply immediately.
/// Shared by the main window's Rooms popup and the menu bar.
struct SpeakerChecklist: View {
    @Environment(SonosStore.self) private var store
    let group: RoomGroup
    /// Show a "Switch" button on speakers outside the group, to control them instead.
    var onSwitch: ((RoomGroup) -> Void)? = nil
    /// Checkbox states awaiting confirmation from the speakers.
    @State private var pending: [String: Bool] = [:]
    @State private var hovered: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            ForEach(store.players) { row($0) }
        }
        .onChange(of: store.groups.map(\.memberIds)) { pending = [:] }
    }

    private func row(_ p: Player) -> some View {
        let actual = group.memberIds.contains(p.id)
        let elsewhere = actual ? nil : store.groups.first { $0.memberIds.contains(p.id) }
        return HStack(spacing: 8) {
            Toggle(isOn: Binding(
                get: { pending[p.id] ?? actual },
                set: { on in
                    pending[p.id] = on
                    if on { store.join(p.id, into: group) } else { store.remove(p, from: group) }
                }
            )) {
                HStack(spacing: 8) {
                    Image(systemName: store.symbol(for: p)).foregroundStyle(.secondary).frame(width: 20)
                    VStack(alignment: .leading, spacing: 0) {
                        Text(p.name).font(.callout)
                        if let e = elsewhere, e.isPlaying {
                            Text(e.subtitle).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                        }
                    }
                }
            }
            .toggleStyle(CheckToggleStyle())
            .disabled(actual && group.memberIds.count == 1)
            Spacer(minLength: 4)
            if let e = elsewhere, let onSwitch {
                Button { onSwitch(e) } label: {
                    Text("Switch").font(.caption.weight(.medium)).padding(.horizontal, 10).padding(.vertical, 4)
                }
                .buttonStyle(.plain)
                .glassEffect(Theme.glass.interactive(), in: .capsule)
                .help("Control \(e.name) instead")
            }
        }
        .padding(.horizontal, 6)
        .padding(.vertical, 3)
        .background(RoundedRectangle(cornerRadius: 8, style: .continuous).fill(.white.opacity(hovered == p.id ? 0.07 : 0)))
        .onHover { hovered = $0 ? p.id : (hovered == p.id ? nil : hovered) }
    }
}

/// The Rooms popup: what this group plays, and which speakers play it.
struct RoomList: View {
    @Environment(SonosStore.self) private var store
    var onPick: () -> Void = {}

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let current = store.selectedGroup {
                HStack(spacing: 12) {
                    ArtworkView(url: current.track?.artURL, placeholderSymbol: store.symbol(for: current), cornerRadius: 9)
                        .frame(width: 44, height: 44)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(current.name).font(.headline).lineLimit(1)
                        Text(current.subtitle).font(.callout).foregroundStyle(.secondary).lineLimit(1)
                    }
                    Spacer(minLength: 0)
                }
                .padding(12)
                .background(Theme.accent.opacity(0.14), in: .rect(cornerRadius: 14, style: .continuous))

                Text("Play in").font(.caption.weight(.semibold)).foregroundStyle(.secondary).padding(.horizontal, 4)
                SpeakerChecklist(group: current, onSwitch: { g in
                    store.select(g)
                    onPick()
                })
                .padding(.horizontal, 4)

                ForEach(store.household.offline, id: \.id) { p in
                    HStack(spacing: 8) {
                        Image(systemName: "wifi.slash").foregroundStyle(.tertiary).frame(width: 20)
                        Text(p.name).font(.callout).foregroundStyle(.secondary)
                        Text("Not responding").font(.caption).foregroundStyle(.tertiary)
                    }
                    .padding(.horizontal, 28)
                }

                Divider()
                HStack(spacing: 8) {
                    Button("Select All") { store.groupAll(into: current) }
                        .disabled(current.memberIds.count == store.players.count)
                    Button("Ungroup") { store.ungroupAll(current) }
                        .disabled(current.memberIds.count < 2)
                    Spacer()
                    Button("Pause All") { store.pauseAll() }
                        .disabled(!store.isAnythingPlaying)
                }
                .buttonStyle(.glass)
                .controlSize(.small)
            }
        }
        .padding(14)
        .popoverWidth(360)
    }
}

struct GroupRow: View {
    @Environment(SonosStore.self) private var store
    let group: RoomGroup
    var selected = false

    var body: some View {
        HStack(spacing: 12) {
            ArtworkView(url: group.track?.artURL, placeholderSymbol: store.symbol(for: group), cornerRadius: 9)
                .frame(width: 40, height: 40)
            VStack(alignment: .leading, spacing: 2) {
                Text(group.name).font(.headline).lineLimit(1)
                Text(group.subtitle).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
            }
            Spacer(minLength: 0)
            Image(systemName: "waveform")
                .font(.caption.weight(.semibold))
                .foregroundStyle(Theme.accent)
                .symbolEffect(.variableColor.iterative.dimInactiveLayers, isActive: group.playback == .playing)
                .opacity(group.isPlaying ? 1 : 0)
            if selected {
                Image(systemName: "checkmark").font(.caption.weight(.bold)).foregroundStyle(Theme.accent)
            }
        }
        .padding(8)
        .background {
            if selected { RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Theme.accent.opacity(0.14)) }
        }
    }
}

/// A checkbox on macOS; a round check on iOS (where checkboxes don't exist).
struct CheckToggleStyle: ToggleStyle {
    func makeBody(configuration: Configuration) -> some View {
        #if os(macOS)
        Toggle(configuration).toggleStyle(.checkbox)
        #else
        Button { configuration.isOn.toggle() } label: {
            HStack(spacing: 10) {
                Image(systemName: configuration.isOn ? "checkmark.circle.fill" : "circle")
                    .font(.title3)
                    .foregroundStyle(configuration.isOn ? Theme.accent : .secondary)
                configuration.label
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        #endif
    }
}
