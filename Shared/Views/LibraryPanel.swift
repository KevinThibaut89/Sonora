import SwiftUI

/// Up Next, shown as a card from the toolbar.
struct QueueCard: View {
    @Environment(SonosStore.self) private var store

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 8) {
                VStack(alignment: .leading, spacing: 1) {
                    Text("Up Next").font(.title3.bold())
                    if let g = store.selectedGroup { Text(g.name).font(.caption).foregroundStyle(.secondary).lineLimit(1) }
                }
                Spacer()
                if let g = store.selectedGroup {
                    Menu {
                        Toggle("Crossfade", isOn: Binding(get: { g.crossfade }, set: { store.setCrossfade(g, $0) }))
                            .disabled(g.source != .queue)
                        Divider()
                        Button("Clear Queue", role: .destructive) { store.clearQueue() }
                            .disabled(store.queue.isEmpty)
                    } label: { Image(systemName: "ellipsis.circle") }
                    #if os(macOS)
                    .menuStyle(.button)
                    #endif
                    .buttonStyle(.plain)
                    .menuIndicator(.hidden)
                    .fixedSize()
                    .help("Queue options")
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 14)
            .padding(.bottom, 8)
            QueueList()
        }
        // Grow with the queue (rows ≈ 50 pt), up to a comfortable maximum.
        #if os(macOS)
        .frame(width: 360, height: min(540, 110 + CGFloat(max(store.queue.count, 2)) * 50))
        #else
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        #endif
    }
}

/// Home: favorites grouped by what they are, then Sonos playlists, then inputs.
struct HomeView: View {
    @Environment(SonosStore.self) private var store

    private func isInput(_ i: LibraryItem) -> Bool { i.subtitle == "Line-In" }

    var body: some View {
        let favorites = store.visibleFavorites
        let music = favorites.filter { !$0.isStream }
        let radio = favorites.filter { $0.isStream && !isInput($0) }
        let inputs = favorites.filter(isInput)
        ScrollView {
            VStack(alignment: .leading, spacing: 34) {
                if store.visibleFavorites.isEmpty && store.playlists.isEmpty {
                    ContentUnavailableView("No Favorites Yet", systemImage: "star",
                                           description: Text("Search for music, or add favorites in the Sonos app."))
                }
                grid("Playlists & Albums", music, minimum: 150)
                grid("Radio", radio, minimum: 130)
                grid("Sonos Playlists", store.playlists, minimum: 130)
                if !inputs.isEmpty {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("Inputs").font(.title2.bold())
                        HStack(spacing: 10) {
                            ForEach(inputs) { i in
                                Button { store.play(i) } label: {
                                    Label(i.title.replacingOccurrences(of: "Audio Component: ", with: ""), systemImage: "cable.connector")
                                        .padding(.horizontal, 14).padding(.vertical, 8)
                                }
                                .buttonStyle(.plain)
                                .glassEffect(Theme.glass.interactive(), in: .capsule)
                                .help("Play \(i.title)")
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, 14)
            .padding(.top, 12)
            .padding(.bottom, 24)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlayScrollers()
        }
        .scrollEdgeEffectStyle(.soft, for: .top)
    }

    @ViewBuilder private func grid(_ title: String, _ items: [LibraryItem], minimum: CGFloat) -> some View {
        if !items.isEmpty {
            VStack(alignment: .leading, spacing: 14) {
                Text(title).font(.title2.bold())
                LazyVGrid(columns: [GridItem(.adaptive(minimum: minimum, maximum: minimum + 40), spacing: 18)], alignment: .leading, spacing: 22) {
                    ForEach(items) { LibraryTile(item: $0) }
                }
            }
        }
    }
}

struct QueueList: View {
    @Environment(SonosStore.self) private var store
    @State private var selection = Set<UInt32>()

    var body: some View {
        let current = store.selectedGroup?.source == .queue ? store.selectedGroup?.queuePosition : nil
        if store.queue.isEmpty {
            ContentUnavailableView("Queue Is Empty", systemImage: "music.note.list", description: Text("Play a favorite or playlist to fill it."))
        } else {
            List(selection: $selection) {
                ForEach(store.queue) { item in
                    QueueRow(item: item, isCurrent: item.position == current, isPast: current.map { item.position < $0 } ?? false,
                             isPlaying: store.selectedGroup?.isPlaying == true)
                        .overlayScrollers()
                        .listRowBackground(
                            RoundedRectangle(cornerRadius: 10, style: .continuous)
                                .fill(item.position == current ? Color.white.opacity(0.1) : .clear)
                                .padding(.horizontal, 6)
                        )
                        .listRowSeparator(.hidden)
                        .tag(item.position)
                        .contextMenu {
                            Button("Play") { store.playQueue(at: item.position) }
                            Button("Remove from Queue", role: .destructive) {
                                store.removeFromQueue(selection.contains(item.position) ? Array(selection) : [item.position])
                            }
                        }
                }
                .onMove { from, to in
                    guard let f = from.first else { return }
                    let target = to > f ? to : to + 1
                    store.moveQueue(from: UInt32(f + 1), to: UInt32(target))
                }
            }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
            .scrollEdgeEffectStyle(.soft, for: .top)
            #if os(macOS)
            .contextMenu(forSelectionType: UInt32.self) { _ in } primaryAction: { ids in
                if let p = ids.first { store.playQueue(at: p) }
            }
            .onDeleteCommand { store.removeFromQueue(Array(selection)); selection = [] }
            #endif
            .safeAreaInset(edge: .bottom) {
                HStack {
                    Text("\(store.queue.count) \(store.queue.count == 1 ? "song" : "songs") · \(Format.time(Double(store.queue.reduce(0) { $0 + Int($1.durationSecs) })))")
                        .font(.caption).foregroundStyle(.secondary)
                    Spacer()
                }
                .padding(10)
            }
        }
    }
}

struct QueueRow: View {
    let item: QueueItem
    let isCurrent: Bool
    var isPast = false
    let isPlaying: Bool

    var body: some View {
        HStack(spacing: 10) {
            ArtworkView(url: item.artURL, cornerRadius: 5)
                .frame(width: 34, height: 34)
                .overlay {
                    if isCurrent {
                        RoundedRectangle(cornerRadius: 5).fill(.black.opacity(0.45))
                        Image(systemName: "waveform")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(.white)
                            .symbolEffect(.variableColor.iterative, isActive: isPlaying)
                    }
                }
            VStack(alignment: .leading, spacing: 1) {
                Text(item.title).lineLimit(1).fontWeight(isCurrent ? .semibold : .regular)
                    .foregroundStyle(isPast ? .secondary : .primary)
                if let a = item.artist { Text(a).font(.caption).foregroundStyle(.secondary).lineLimit(1) }
            }
            Spacer(minLength: 0)
            if item.durationSecs > 0 {
                Text(Format.time(Double(item.durationSecs))).font(.caption.monospacedDigit()).foregroundStyle(.tertiary)
            }
        }
        .padding(.vertical, 2)
    }
}

struct FavoritesGrid: View {
    @Environment(SonosStore.self) private var store
    let items: [LibraryItem]
    let empty: String

    var body: some View {
        if items.isEmpty {
            ContentUnavailableView(empty, systemImage: "star", description: Text("Add favorites in the Sonos app; they appear here."))
        } else {
            ScrollView {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 120, maximum: 160), spacing: 14)], spacing: 18) {
                    ForEach(items) { item in
                        LibraryTile(item: item)
                    }
                }
                .padding(14)
            }
            .scrollEdgeEffectStyle(.soft, for: .top)
        }
    }
}

struct LibraryTile: View {
    @Environment(SonosStore.self) private var store
    let item: LibraryItem
    @State private var hovering = false

    var body: some View {
        Button { store.play(item) } label: {
            VStack(alignment: .leading, spacing: 6) {
                ArtworkView(url: item.artURL, placeholderSymbol: symbol, cornerRadius: 12, placeholderSeed: item.title)
                    .overlay(alignment: .bottomTrailing) {
                        Image(systemName: "play.fill")
                            .font(.system(size: 13, weight: .bold))
                            .frame(width: 32, height: 32)
                            .glassEffect(Theme.glass.interactive(), in: .circle)
                            .padding(8)
                            .opacity(hovering ? 1 : 0)
                            .scaleEffect(hovering ? 1 : 0.7)
                    }
                    .shadow(color: .black.opacity(hovering ? 0.25 : 0.1), radius: hovering ? 10 : 4, y: 3)
                Text(item.title).font(.callout.weight(.medium)).lineLimit(1)
                if let s = item.subtitle { Text(s).font(.caption).foregroundStyle(.secondary).lineLimit(1) }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .scaleEffect(hovering ? 1.03 : 1)
        .animation(.spring(duration: 0.3, bounce: 0.35), value: hovering)
        .onHover { hovering = $0 }
        .help("Play \(item.title)")
        .contextMenu { LibraryQueueMenu(item: item) }
    }

    private var symbol: String {
        if item.subtitle == "Line-In" { return "cable.connector" }
        if item.isStream { return "antenna.radiowaves.left.and.right" }
        return item.kind == .playlist ? "music.note.list" : "star.fill"
    }
}

struct PlaylistList: View {
    @Environment(SonosStore.self) private var store

    var body: some View {
        if store.playlists.isEmpty {
            ContentUnavailableView("No Sonos Playlists", systemImage: "music.note.list")
        } else {
            List(store.playlists) { p in
                HStack {
                    Image(systemName: "music.note.list")
                        .frame(width: 34, height: 34)
                        .background(.quaternary, in: .rect(cornerRadius: 6))
                    Text(p.title)
                    Spacer()
                    Button { store.play(p) } label: { Image(systemName: "play.fill") }
                        .buttonStyle(.glass)
                        .controlSize(.small)
                }
                .contentShape(Rectangle())
                .onTapGesture(count: 2) { store.play(p) }
                .contextMenu { LibraryQueueMenu(item: p) }
            }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
        }
    }
}

/// Queue actions for a Sonos Favorite or playlist. Radio and inputs can only start right away.
struct LibraryQueueMenu: View {
    @Environment(SonosStore.self) private var store
    let item: LibraryItem

    var body: some View {
        if item.isStream {
            Button("Play", systemImage: "play.fill") { store.play(item) }
        } else {
            Button("Play Now", systemImage: "play.fill") { store.play(item, .playNow) }
            Button("Play Next", systemImage: "text.line.first.and.arrowtriangle.forward") { store.play(item, .playNext) }
            Button("Add to Queue", systemImage: "text.append") { store.play(item, .addToEnd) }
            Divider()
            Button("Replace Queue", systemImage: "arrow.triangle.2.circlepath") { store.play(item, .replaceQueue) }
        }
    }
}
