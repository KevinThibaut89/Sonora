import SwiftUI

/// Every playlist the user has: Sonos playlists, then their own playlists on each linked service.
struct PlaylistsView: View {
    @Environment(SonosStore.self) private var store
    @State private var stack: [MediaItem] = []
    @State private var loading = false

    private let columns = [GridItem(.adaptive(minimum: 150, maximum: 190), spacing: 18)]

    private var services: [MusicService] { store.libraryServices }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 34) {
                if let item = stack.last {
                    BrowseView(item: item, onOpen: { stack.append($0) }, onBack: { stack.removeLast() })
                } else {
                    header
                    sonosSection
                    ForEach(services.filter { store.servicePlaylists[$0.id]?.isEmpty != true }, id: \.id) { serviceSection($0) }
                }
            }
            .padding(.horizontal, 14)
            .padding(.top, 12)
            .padding(.bottom, 32)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlayScrollers()
        }
        .scrollEdgeEffectStyle(.soft, for: .top)
        .task { await reload(force: false) }
        .refreshable { await reload(force: true) }
        #if os(iOS)
        .toolbar { ToolbarItem(placement: .topBarTrailing) { newMenu } }
        #endif
    }

    private func reload(force: Bool) async {
        loading = true
        defer { loading = false }
        if force { await store.loadLibrary() }
        let store = store
        await withTaskGroup(of: Void.self) { group in
            for s in services { group.addTask { await store.loadServicePlaylists(s.id, force: force) } }
        }
    }

    @ViewBuilder private var header: some View {
        #if os(macOS)
        HStack(spacing: 10) {
            Text("Playlists").font(.largeTitle.bold())
            if loading { ProgressView().controlSize(.small) }
            Spacer()
            newMenu.buttonStyle(.glass)
        }
        #endif
    }

    private var newMenu: some View {
        Menu {
            Button("New Sonos Playlist…", systemImage: "hifispeaker") { store.promptNewPlaylist() }
            ForEach(services.filter { store.servicePlaylists[$0.id]?.isEmpty == false }, id: \.id) { s in
                Button("New \(s.name) Playlist…", systemImage: "music.note.list") { store.promptNewServicePlaylist(s.id, adding: nil) }
            }
        } label: {
            Label("New Playlist", systemImage: "plus")
        }
        .menuIndicator(.hidden)
        .fixedSize()
    }

    private var sonosSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Sonos Playlists").font(.title2.bold())
            LazyVGrid(columns: columns, alignment: .leading, spacing: 22) {
                ForEach(store.playlists) { p in
                    SonosPlaylistTile(item: p)
                }
                AddTile(title: "New Playlist", symbol: "plus") { store.promptNewPlaylist() }
            }
        }
    }

    @ViewBuilder private func serviceSection(_ s: MusicService) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                ServiceBadge(service: s, size: 24)
                Text("\(s.name) Playlists").font(.title2.bold())
            }
            if let lists = store.servicePlaylists[s.id] {
                if lists.isEmpty {
                    Text("No playlists in your \(s.name) library yet.").foregroundStyle(.secondary)
                } else {
                    MediaGrid(items: lists, onOpen: { stack.append($0) })
                }
            } else {
                ProgressView().frame(maxWidth: .infinity, minHeight: 120)
            }
        }
    }
}

/// Artists, Albums or Songs from each linked service's collection.
struct CollectionView: View {
    @Environment(SonosStore.self) private var store
    let page: LibraryPage
    @State private var stack: [MediaItem] = []
    @State private var reload = 0

    private var services: [MusicService] { store.libraryServices }
    /// Services that have (or may still turn out to have) this folder.
    private var shown: [MusicService] {
        services.filter { store.collections[$0.id] == nil || store.collections[$0.id]?[page] != nil }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 34) {
                if let item = stack.last {
                    BrowseView(item: item, onOpen: { stack.append($0) }, onBack: { stack.removeLast() })
                } else {
                    #if os(macOS)
                    Text(page.title).font(.largeTitle.bold())
                    #endif
                    if shown.isEmpty {
                        ContentUnavailableView("No \(page.title)", systemImage: page.symbol,
                                               description: Text(services.isEmpty
                                                   ? "Connect a music service from the search field's source menu to see your \(page.title.lowercased()) here."
                                                   : "Your music services don't list your \(page.title.lowercased())."))
                    }
                    ForEach(shown, id: \.id) { s in
                        CollectionSection(service: s, page: page, showName: shown.count > 1, reload: reload) { stack.append($0) }
                    }
                }
            }
            .padding(.horizontal, 14)
            .padding(.top, 12)
            .padding(.bottom, 32)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlayScrollers()
        }
        .scrollEdgeEffectStyle(.soft, for: .top)
        .onChange(of: page) { stack = [] }
        .refreshable { reload += 1 }
    }
}

/// One service's part of a library page; loads on its own so a slow service doesn't hold up the others.
private struct CollectionSection: View {
    @Environment(SonosStore.self) private var store
    let service: MusicService
    let page: LibraryPage
    let showName: Bool
    let reload: Int
    let onOpen: (MediaItem) -> Void
    @State private var error: String?

    var body: some View {
        let folder = store.collections[service.id]?[page]
        let items = store.collectionItems(service.id, page)
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                if showName {
                    ServiceBadge(service: service, size: 24)
                    Text(service.name).font(.title2.bold())
                }
                Spacer()
                if let folder, folder.canPlay, items?.isEmpty == false {
                    Button { store.play(folder) } label: { Label("Play All", systemImage: "play.fill") }
                        .buttonStyle(.glassProminent)
                    Button { store.play(folder, .addToEnd) } label: { Label("Add to Queue", systemImage: "text.append") }
                        .buttonStyle(.glass)
                }
            }
            if let error {
                Label(error, systemImage: "exclamationmark.triangle").foregroundStyle(.secondary)
            } else if let items {
                if items.isEmpty {
                    Text("No \(page.title.lowercased()) in your \(service.name) library yet.").foregroundStyle(.secondary)
                } else {
                    content(items)
                }
            } else {
                ProgressView().frame(maxWidth: .infinity, minHeight: 160)
            }
        }
        .task(id: "\(page.rawValue)|\(reload)") {
            do {
                try await store.loadCollectionItems(service.id, page, force: reload > 0)
                error = nil
            } catch {
                self.error = error.localizedDescription
            }
        }
    }

    @ViewBuilder private func content(_ items: [MediaItem]) -> some View {
        switch page {
        case .songs:
            LazyVStack(spacing: 2) { ForEach(items, id: \.id) { TrackRow(item: $0) } }
        case .artists:
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 130, maximum: 160), spacing: 18)], alignment: .leading, spacing: 22) {
                ForEach(items, id: \.id) { a in ArtistTile(item: a) { onOpen(a) } }
            }
        default:
            MediaGrid(items: items, onOpen: onOpen)
        }
    }
}

/// A round artist portrait with its name; opens the artist.
struct ArtistTile: View {
    let item: MediaItem
    var size: CGFloat? = nil
    let onOpen: () -> Void
    @State private var hovering = false

    var body: some View {
        Button(action: onOpen) {
            VStack(spacing: 8) {
                ArtworkView(url: item.artURL, placeholderSymbol: "music.microphone", cornerRadius: 999, placeholderSeed: item.title)
                    .aspectRatio(1, contentMode: .fit)
                    .frame(width: size, height: size)
                    .clipShape(Circle())
                    .shadow(color: .black.opacity(hovering ? 0.3 : 0.12), radius: hovering ? 12 : 5, y: 4)
                Text(item.title).font(.callout.weight(.medium)).lineLimit(1)
                    .frame(maxWidth: size ?? .infinity)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .scaleEffect(hovering ? 1.02 : 1)
        .animation(.spring(duration: 0.3, bounce: 0.3), value: hovering)
        .onHover { hovering = $0 }
        .contextMenu {
            if item.canPlay { QueueMenu(item: item) }
            Button("Open", action: onOpen)
        }
    }
}

/// A Sonos playlist on the Playlists page: click opens it, the play button plays it.
struct SonosPlaylistTile: View {
    @Environment(SonosStore.self) private var store
    let item: LibraryItem
    @State private var hovering = false

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            ArtworkView(url: item.artURL, placeholderSymbol: "music.note.list", cornerRadius: 12, placeholderSeed: item.title)
                .overlay(alignment: .bottomTrailing) {
                    Button { store.play(item) } label: {
                        Image(systemName: "play.fill").font(.system(size: 14, weight: .bold)).frame(width: 36, height: 36)
                    }
                    .buttonStyle(.plain)
                    .glassEffect(Theme.glass.interactive(), in: .circle)
                    .padding(8)
                    #if os(macOS)
                    .opacity(hovering ? 1 : 0)
                    .scaleEffect(hovering ? 1 : 0.7)
                    #endif
                    .accessibilityLabel("Play \(item.title)")
                }
                .shadow(color: .black.opacity(hovering ? 0.3 : 0.12), radius: hovering ? 12 : 5, y: 4)
            Text(item.title).font(.callout.weight(.medium)).lineLimit(1)
            Text("Sonos Playlist").font(.caption).foregroundStyle(.secondary).lineLimit(1)
        }
        .contentShape(Rectangle())
        .scaleEffect(hovering ? 1.02 : 1)
        .animation(.spring(duration: 0.3, bounce: 0.3), value: hovering)
        .onHover { hovering = $0 }
        .onTapGesture { store.openPlaylist = item }
        .contextMenu {
            Button("Play", systemImage: "play.fill") { store.play(item) }
            Button("Play Next", systemImage: "text.line.first.and.arrowtriangle.forward") { store.play(item, .playNext) }
            Button("Add to Queue", systemImage: "text.append") { store.play(item, .addToEnd) }
            LibraryItemMenu(item: item)
        }
        .help("Open \(item.title)")
    }
}
