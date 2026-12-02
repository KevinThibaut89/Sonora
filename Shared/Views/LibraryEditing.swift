import SwiftUI

// MARK: - Menus

/// "Add to Playlist ▸" with Sonos playlists, then the service's own playlists for its items.
struct AddToPlaylistMenu: View {
    @Environment(SonosStore.self) private var store
    let entry: PlaylistEntry

    var body: some View {
        Menu("Add to Playlist", systemImage: "text.badge.plus") {
            Button("New Sonos Playlist…", systemImage: "plus") { store.promptNewPlaylist(adding: entry) }
            if !store.playlists.isEmpty {
                Section("Sonos Playlists") {
                    ForEach(store.playlists) { p in
                        Button(p.title) { store.add(entry, to: p) }
                    }
                }
            }
            if case .media(let item) = entry, let own = store.servicePlaylists[item.serviceId] {
                let name = store.services.first { $0.id == item.serviceId }?.name ?? "Service"
                Section("\(name) Playlists") {
                    Button("New \(name) Playlist…", systemImage: "plus") { store.promptNewServicePlaylist(item.serviceId, adding: item) }
                    ForEach(own.filter { $0.id != item.id }, id: \.id) { p in
                        Button(p.title) { store.add(item, toServicePlaylist: p) }
                    }
                }
            }
        }
    }
}

/// Library actions for a search / browse result.
struct MediaLibraryMenu: View {
    @Environment(SonosStore.self) private var store
    let item: MediaItem

    var body: some View {
        if item.canFavorite || item.canAddToPlaylist || item.editable { Divider() }
        if item.canFavorite {
            Button("Add to Favorites", systemImage: "star") { store.addFavorite(item) }
        }
        if item.canAddToPlaylist { AddToPlaylistMenu(entry: .media(item)) }
        if item.editable {
            Button("Rename Playlist…", systemImage: "pencil") { store.promptRename(servicePlaylist: item) }
            Button("Delete Playlist", systemImage: "trash", role: .destructive) { store.delete(servicePlaylist: item) }
        }
    }
}

/// Library actions for a Sonos Favorite or Sonos playlist tile.
struct LibraryItemMenu: View {
    @Environment(SonosStore.self) private var store
    let item: LibraryItem

    var body: some View {
        if item.isSonosPlaylist {
            Divider()
            Button("Open Playlist", systemImage: "music.note.list") { store.openPlaylist = item }
            Button("Rename…", systemImage: "pencil") { store.promptRename(item) }
            Button("Delete Playlist", systemImage: "trash", role: .destructive) { store.deletePlaylist(item) }
        } else if item.isFavorite {
            Divider()
            if item.canAddToPlaylist { AddToPlaylistMenu(entry: .library(item)) }
            Button("Remove from Favorites", systemImage: "star.slash", role: .destructive) { store.removeFavorite(item) }
        }
    }
}

// MARK: - Prompts, confirmations, playlist sheet

/// Presents the store's pending name prompt, confirmation and open playlist. Attach once, at the root.
struct LibraryPresenter: ViewModifier {
    @Environment(SonosStore.self) private var store
    @State private var text = ""

    func body(content: Content) -> some View {
        @Bindable var store = store
        content
            .alert(
                store.namePrompt?.title ?? "",
                isPresented: Binding(get: { store.namePrompt != nil }, set: { if !$0 { store.namePrompt = nil } }),
                presenting: store.namePrompt
            ) { p in
                TextField("Name", text: $text)
                Button("Cancel", role: .cancel) {}
                Button(p.action) {
                    let name = text.trimmingCharacters(in: .whitespacesAndNewlines)
                    if !name.isEmpty { p.onSubmit(name) }
                }
                .keyboardShortcut(.defaultAction)
            } message: { p in
                if let m = p.message { Text(m) }
            }
            .onChange(of: store.namePrompt?.id) { text = store.namePrompt?.initial ?? "" }
            .confirmationDialog(
                store.confirmation?.title ?? "",
                isPresented: Binding(get: { store.confirmation != nil }, set: { if !$0 { store.confirmation = nil } }),
                titleVisibility: .visible,
                presenting: store.confirmation
            ) { c in
                Button(c.action, role: .destructive) { c.onConfirm() }
                Button("Cancel", role: .cancel) {}
            } message: { c in
                Text(c.message)
            }
            .sheet(item: $store.openPlaylist) { p in
                PlaylistDetailView(playlist: p)
            }
    }
}

extension View {
    func libraryPresenter() -> some View { modifier(LibraryPresenter()) }
}

/// Errors and confirmations, as a capsule at the bottom of the window.
struct StatusToast: View {
    @Environment(SonosStore.self) private var store

    var body: some View {
        Group {
            if let msg = store.errorMessage {
                Label(msg, systemImage: "exclamationmark.triangle.fill")
                    .font(.callout)
                    .padding(.horizontal, 16).padding(.vertical, 10)
                    .glassEffect(Theme.glass.tint(.red.opacity(0.2)), in: .capsule)
                    .onTapGesture { store.errorMessage = nil }
            } else if let msg = store.notice {
                Label(msg, systemImage: "checkmark.circle.fill")
                    .font(.callout)
                    .lineLimit(1)
                    .padding(.horizontal, 16).padding(.vertical, 10)
                    .glassEffect(Theme.glass, in: .capsule)
                    .onTapGesture { store.notice = nil }
            }
        }
        .transition(.move(edge: .bottom).combined(with: .opacity))
        .animation(.spring(duration: 0.35), value: store.errorMessage ?? store.notice)
    }
}

/// A Sonos playlist: its tracks, with reordering, removal, rename and delete.
struct PlaylistDetailView: View {
    @Environment(SonosStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let playlist: LibraryItem

    @State private var tracks: [QueueItem]?
    @State private var selection = Set<UInt32>()
    @State private var failed: String?

    private var current: LibraryItem { store.playlists.first { $0.id == playlist.id } ?? playlist }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            header
            Divider().opacity(0.4)
            content
        }
        #if os(macOS)
        .frame(width: 460, height: 560)
        #else
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        #endif
        .task(id: current.title) { await reload() }
    }

    private var header: some View {
        HStack(spacing: 14) {
            ArtworkView(url: current.artURL, placeholderSymbol: "music.note.list", cornerRadius: 10, placeholderSeed: current.title)
                .frame(width: 64, height: 64)
            VStack(alignment: .leading, spacing: 3) {
                Text(current.title).font(.title3.bold()).lineLimit(2)
                if let t = tracks {
                    Text("\(t.count) \(t.count == 1 ? "song" : "songs") · \(Format.time(Double(t.reduce(0) { $0 + Int($1.durationSecs) })))")
                        .font(.caption).foregroundStyle(.secondary)
                }
            }
            Spacer(minLength: 8)
            Button { store.play(current) } label: { Label("Play", systemImage: "play.fill") }
                .buttonStyle(.glassProminent)
                .disabled(tracks?.isEmpty ?? true)
            Menu {
                Button("Play Next", systemImage: "text.line.first.and.arrowtriangle.forward") { store.play(current, .playNext) }
                Button("Add to Queue", systemImage: "text.append") { store.play(current, .addToEnd) }
                Divider()
                Button("Rename…", systemImage: "pencil") { store.promptRename(current) }
                Button("Delete Playlist", systemImage: "trash", role: .destructive) { store.deletePlaylist(current) }
            } label: { Image(systemName: "ellipsis") }
            #if os(macOS)
            .menuStyle(.button)
            #endif
            .buttonStyle(.glass)
            .menuIndicator(.hidden)
            .fixedSize()
            #if os(macOS)
            Button("Done") { dismiss() }.keyboardShortcut(.cancelAction)
            #endif
        }
        .padding(16)
    }

    @ViewBuilder private var content: some View {
        if let failed {
            ContentUnavailableView("Can't Load Playlist", systemImage: "exclamationmark.triangle", description: Text(failed))
        } else if let tracks {
            if tracks.isEmpty {
                ContentUnavailableView("Empty Playlist", systemImage: "music.note.list",
                                       description: Text("Add songs from search with “Add to Playlist”."))
            } else {
                List(selection: $selection) {
                    ForEach(tracks) { t in
                        QueueRow(item: t, isCurrent: false, isPlaying: false)
                            .listRowBackground(Color.clear)
                            .listRowSeparator(.hidden)
                            .tag(t.position)
                            .contextMenu {
                                Button("Remove from Playlist", systemImage: "trash", role: .destructive) {
                                    remove(selection.contains(t.position) ? Array(selection) : [t.position])
                                }
                            }
                    }
                    .onMove { from, to in
                        guard let f = from.first else { return }
                        move(from: f, to: to)
                    }
                    .onDelete { idx in remove(idx.map { tracks[$0].position }) }
                }
                .listStyle(.plain)
                .scrollContentBackground(.hidden)
                #if os(macOS)
                .onDeleteCommand { remove(Array(selection)) }
                #endif
            }
        } else {
            ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private func reload() async {
        do {
            tracks = try await store.playlistTracks(current)
            failed = nil
        } catch {
            failed = error.localizedDescription
        }
    }

    private func remove(_ positions: [UInt32]) {
        guard !positions.isEmpty else { return }
        selection = []
        tracks?.removeAll { positions.contains($0.position) }
        Task {
            do { try await store.removeFromPlaylist(current, positions: positions) } catch { store.report(error) }
            await reload()
        }
    }

    /// `to` is a List insertion index (before the item at `to`).
    private func move(from: Int, to: Int) {
        guard var t = tracks else { return }
        let target = to > from ? to - 1 : to
        guard target != from else { return }
        t.move(fromOffsets: IndexSet(integer: from), toOffset: to)
        tracks = t
        Task {
            do { try await store.moveInPlaylist(current, from: UInt32(from + 1), to: UInt32(target + 1)) } catch { store.report(error) }
            await reload()
        }
    }
}
