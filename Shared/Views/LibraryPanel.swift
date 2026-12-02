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
                        Button("Save Queue as Playlist…", systemImage: "square.and.arrow.down") { store.promptSaveQueue() }
                            .disabled(store.queue.isEmpty)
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

/// Home: favorites grouped by what they are, Sonos playlists and inputs, arranged by the user
/// (Edit: reorder and hide sections, drag tiles, remove favorites, create playlists).
extension EnvironmentValues {
    /// Hides the Mac's library sidebar (clicking empty space on Home); nil elsewhere.
    @Entry var hideSidebar: (() -> Void)? = nil
}

struct HomeView: View {
    @Environment(SonosStore.self) private var store
    @Environment(\.hideSidebar) private var hideSidebar

    var body: some View {
        let editing = store.editingHome
        let layout = store.homeLayout
        let sections = layout.sections.filter { s in
            (editing || !layout.hidden.contains(s)) && (!store.homeItems(s).isEmpty || (editing && s == .playlists))
        }
        ScrollView {
            VStack(alignment: .leading, spacing: 34) {
                if store.visibleFavorites.isEmpty && store.playlists.isEmpty && !editing {
                    ContentUnavailableView("No Favorites Yet", systemImage: "star",
                                           description: Text("Search for music, or add favorites in the Sonos app."))
                }
                ForEach(Array(sections.enumerated()), id: \.element) { index, section in
                    HomeSectionView(section: section, isFirst: index == 0, isLast: index == sections.count - 1)
                }
                if sections.isEmpty && !store.visibleFavorites.isEmpty {
                    ContentUnavailableView {
                        Label("Every Section Is Hidden", systemImage: "eye.slash")
                    } actions: {
                        Button("Show All Sections") { store.homeLayout.hidden = [] }.buttonStyle(.glass)
                    }
                }
            }
            .padding(.horizontal, 14)
            .padding(.top, 12)
            .padding(.bottom, 24)
            .frame(maxWidth: .infinity, alignment: .leading)
            // Like the iOS Home Screen: tapping empty space ends editing; otherwise it hides the sidebar.
            .background {
                if editing || hideSidebar != nil {
                    Color.clear.contentShape(Rectangle()).onTapGesture {
                        if editing { store.editingHome = false } else { hideSidebar?() }
                    }
                }
            }
            .animation(.spring(duration: 0.35), value: layout)
            .animation(.spring(duration: 0.35), value: editing)
            .overlayScrollers()
        }
        .scrollEdgeEffectStyle(.soft, for: .top)
    }

}

/// Shown while editing Home (which starts by clicking and holding a tile, like on iOS).
struct HomeDoneButton: View {
    @Environment(SonosStore.self) private var store

    var body: some View {
        Button("Done") { store.editingHome = false }
            .buttonStyle(.glassProminent)
            .fontWeight(.semibold)
            .keyboardShortcut(.cancelAction)
            .transition(.scale.combined(with: .opacity))
    }
}

struct HomeSectionView: View {
    @Environment(SonosStore.self) private var store
    let section: HomeSection
    let isFirst: Bool
    let isLast: Bool

    var body: some View {
        let editing = store.editingHome
        let hidden = store.homeLayout.hidden.contains(section)
        let items = store.homeItems(section)
        VStack(alignment: .leading, spacing: 14) {
            header(editing: editing, hidden: hidden)
            Group {
                if section == .inputs {
                    inputs(items, editing: editing)
                } else {
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: minimum, maximum: minimum + 40), spacing: 18)], alignment: .leading, spacing: 22) {
                        ForEach(items) { item in
                            LibraryTile(item: item, editing: editing)
                                .dropDestination(for: String.self) { ids, _ in
                                    guard let id = ids.first, items.contains(where: { $0.id == id }) else { return false }
                                    withAnimation(.spring(duration: 0.3)) { store.moveTile(id, before: item.id, in: section) }
                                    return true
                                }
                        }
                        if editing { addTile }
                    }
                }
            }
            .opacity(editing && hidden ? 0.35 : 1)
        }
    }

    private var minimum: CGFloat { section == .music ? 150 : 130 }

    @ViewBuilder private func header(editing: Bool, hidden: Bool) -> some View {
        HStack(spacing: 8) {
            Text(section.title).font(.title2.bold())
                .foregroundStyle(editing && hidden ? .secondary : .primary)
            if editing {
                Group {
                    Button { store.homeLayout.move(section, by: -1) } label: { Image(systemName: "chevron.up") }
                        .disabled(isFirst)
                        .help("Move \(section.title) up")
                    Button { store.homeLayout.move(section, by: 1) } label: { Image(systemName: "chevron.down") }
                        .disabled(isLast)
                        .help("Move \(section.title) down")
                    Button { store.homeLayout.toggleHidden(section) } label: { Image(systemName: hidden ? "eye.slash" : "eye") }
                        .help(hidden ? "Show \(section.title) on Home" : "Hide \(section.title) from Home")
                }
                .buttonStyle(.glass)
                .controlSize(.small)
            }
            Spacer(minLength: 0)
            if isFirst && editing { HomeDoneButton() }
        }
    }

    /// The last tile while editing: create a playlist, or go find music to favorite.
    @ViewBuilder private var addTile: some View {
        if section == .playlists {
            AddTile(title: "New Playlist", symbol: "plus") { store.promptNewPlaylist() }
        } else if section == .music || section == .radio {
            AddTile(title: "Add Favorites", symbol: "magnifyingglass") {
                store.editingHome = false
                store.focusSearchToken += 1
                store.show("Search, then choose Add to Favorites from a result’s menu")
            }
        }
    }

    private func inputs(_ items: [LibraryItem], editing: Bool) -> some View {
        HStack(spacing: 10) {
            ForEach(items) { i in
                Button { store.play(i) } label: {
                    Label(i.title.replacingOccurrences(of: "Audio Component: ", with: ""), systemImage: "cable.connector")
                        .padding(.horizontal, 14).padding(.vertical, 8)
                }
                .buttonStyle(.plain)
                .glassEffect(Theme.glass.interactive(), in: .capsule)
                .disabled(editing)
                .help("Play \(i.title)")
                .contextMenu { LibraryItemMenu(item: i) }
            }
        }
    }
}

/// Tiles drag only while editing; otherwise they offer their menu (on iOS, with "Edit Home").
private struct EditingTileModifier: ViewModifier {
    let item: LibraryItem
    let editing: Bool
    let startEditing: () -> Void

    func body(content: Content) -> some View {
        if editing {
            content.draggable(item.id)
        } else {
            content.contextMenu {
                #if os(iOS)
                Button("Edit Home", systemImage: "square.grid.2x2") { startEditing() }
                Divider()
                #endif
                LibraryQueueMenu(item: item)
                LibraryItemMenu(item: item)
            }
        }
    }
}

/// A dashed placeholder tile shown at the end of a section while editing Home.
struct AddTile: View {
    let title: String
    let symbol: String
    let action: () -> Void
    @State private var hovering = false

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 6) {
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .strokeBorder(style: StrokeStyle(lineWidth: 1.5, dash: [6, 5]))
                    .foregroundStyle(.secondary.opacity(hovering ? 0.9 : 0.5))
                    .aspectRatio(1, contentMode: .fit)
                    .overlay { Image(systemName: symbol).font(.title.weight(.medium)).foregroundStyle(.secondary) }
                    .background(.white.opacity(hovering ? 0.06 : 0.02), in: .rect(cornerRadius: 12, style: .continuous))
                Text(title).font(.callout.weight(.medium)).foregroundStyle(.secondary).lineLimit(1)
                Text(" ").font(.caption)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .onHover { hovering = $0 }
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
    var editing = false
    @State private var hovering = false

    var body: some View {
        Group {
            VStack(alignment: .leading, spacing: 6) {
                ArtworkView(url: item.artURL, placeholderSymbol: symbol, cornerRadius: 12, placeholderSeed: item.title)
                    .overlay(alignment: .bottomTrailing) {
                        Image(systemName: "play.fill")
                            .font(.system(size: 13, weight: .bold))
                            .frame(width: 32, height: 32)
                            .glassEffect(Theme.glass.interactive(), in: .circle)
                            .padding(8)
                            .opacity(hovering && !editing ? 1 : 0)
                            .scaleEffect(hovering && !editing ? 1 : 0.7)
                    }
                    .shadow(color: .black.opacity(hovering ? 0.25 : 0.1), radius: hovering ? 10 : 4, y: 3)
                Text(item.title).font(.callout.weight(.medium)).lineLimit(1)
                if let s = item.subtitle { Text(s).font(.caption).foregroundStyle(.secondary).lineLimit(1) }
            }
            .contentShape(Rectangle())
        }
        #if os(macOS)
        // Click to play; click and hold to start editing Home (like the iOS Home Screen).
        .gesture(
            LongPressGesture(minimumDuration: 0.5)
                .onEnded { _ in startEditing() }
                .exclusively(before: TapGesture().onEnded { if !editing { store.play(item) } })
        )
        #else
        .onTapGesture { if !editing { store.play(item) } }
        #endif
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
        .accessibilityAction(named: "Edit Home") { startEditing() }
        .overlay(alignment: .topLeading) {
            if editing && (item.isFavorite || item.isSonosPlaylist) {
                Button {
                    if item.isSonosPlaylist { store.deletePlaylist(item) } else { store.removeFavorite(item) }
                } label: {
                    Image(systemName: "minus")
                        .font(.system(size: 12, weight: .heavy))
                        .foregroundStyle(.white)
                        .frame(width: 26, height: 26)
                        .background(.red.gradient, in: .circle)
                        .shadow(color: .black.opacity(0.3), radius: 3, y: 1)
                }
                .buttonStyle(.plain)
                .offset(x: -8, y: -8)
                .transition(.scale.combined(with: .opacity))
                .help(item.isSonosPlaylist ? "Delete playlist" : "Remove from Favorites")
                .accessibilityLabel(item.isSonosPlaylist ? "Delete \(item.title)" : "Remove \(item.title) from Favorites")
            }
        }
        .rotationEffect(.degrees(editing ? (item.id.hashValue % 2 == 0 ? -0.8 : 0.8) : 0))
        .scaleEffect(hovering && !editing ? 1.03 : 1)
        .animation(.spring(duration: 0.3, bounce: 0.35), value: hovering)
        .onHover { hovering = $0 }
        .help(editing ? "Drag to rearrange" : "Play \(item.title) · click and hold to edit Home")
        .modifier(EditingTileModifier(item: item, editing: editing, startEditing: startEditing))
    }

    private func startEditing() {
        guard !editing else { return }
        Platform.edgeHaptic()
        withAnimation(.spring(duration: 0.35)) { store.editingHome = true }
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
                .contextMenu { LibraryQueueMenu(item: p); LibraryItemMenu(item: p) }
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
