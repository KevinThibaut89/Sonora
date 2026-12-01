import SwiftUI

/// Every room in the group with its own volume and, one click away, its sound settings.
struct RoomVolumesPopover: View {
    @Environment(SonosStore.self) private var store
    let group: RoomGroup
    var showGroupVolume = false
    @State private var expanded: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(group.memberIds.count > 1 ? "Room Volumes" : group.name).font(.headline)
            if showGroupVolume && group.memberIds.count > 1 {
                GroupVolumeControl(group: group)
            }
            ForEach(store.members(of: group)) { p in
                VStack(alignment: .leading, spacing: 8) {
                    HStack(spacing: 10) {
                        Image(systemName: store.symbol(for: p)).foregroundStyle(.secondary).frame(width: 18)
                        Text(p.name).font(.callout.weight(.medium))
                        Spacer()
                        Text("\(p.volume)").font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                        Button { store.setMute(p, !p.muted) } label: {
                            Image(systemName: p.muted ? "speaker.slash.fill" : "speaker.fill")
                                .foregroundStyle(p.muted ? .secondary : .primary)
                                .frame(width: 18)
                        }
                        .buttonStyle(.plain)
                        .help(p.muted ? "Unmute \(p.name)" : "Mute \(p.name)")
                        Button { withAnimation(.snappy) { expanded = expanded == p.id ? nil : p.id } } label: {
                            Image(systemName: "slider.horizontal.3")
                                .foregroundStyle(expanded == p.id ? Theme.accent : .secondary)
                                .frame(width: 18)
                        }
                        .buttonStyle(.plain)
                        .help("Sound settings for \(p.name)")
                    }
                    VolumeSlider(volume: p.volume, muted: p.muted) { store.setVolume(p, $0) }
                    if expanded == p.id {
                        EQPanel(player: p)
                            .transition(.opacity.combined(with: .move(edge: .top)))
                    }
                }
                .padding(12)
                .background(.white.opacity(0.05), in: .rect(cornerRadius: 14, style: .continuous))
            }
        }
        .padding(16)
        .popoverWidth(340)
    }
}

/// Bass, treble, loudness and home-theater options for one speaker.
struct EQPanel: View {
    @Environment(SonosStore.self) private var store
    let player: Player

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            EQSlider(title: "Bass", value: player.bass) { store.setEQ(player, .bass($0)) }
            EQSlider(title: "Treble", value: player.treble) { store.setEQ(player, .treble($0)) }
            Toggle("Loudness", isOn: Binding(get: { player.loudness }, set: { store.setEQ(player, .loudness($0)) }))
            if let night = player.nightMode {
                Toggle("Night Sound", isOn: Binding(get: { night }, set: { store.setEQ(player, .nightMode($0)) }))
            }
            if let speech = player.speechEnhancement {
                Toggle("Speech Enhancement", isOn: Binding(get: { speech }, set: { store.setEQ(player, .speechEnhancement($0)) }))
            }
            if player.hasTvInput {
                Button("Switch to TV", systemImage: "tv") { store.playTV(player) }
                    .buttonStyle(.glass)
                    .controlSize(.small)
            }
        }
        .toggleStyle(.switch)
        .controlSize(.small)
        .font(.callout)
    }
}

struct EQSlider: View {
    let title: String
    let value: Int16
    let onCommit: (Int16) -> Void
    @State private var local: Double = 0

    var body: some View {
        HStack {
            Text(title).frame(width: 52, alignment: .leading)
            Slider(value: $local, in: -10...10, step: 1) { editing in
                if !editing { onCommit(Int16(local)) }
            }
            Text(local > 0 ? "+\(Int(local))" : "\(Int(local))")
                .monospacedDigit().foregroundStyle(.secondary).frame(width: 26, alignment: .trailing)
        }
        .onAppear { local = Double(value) }
        .onChange(of: value) { _, v in local = Double(v) }
    }
}
