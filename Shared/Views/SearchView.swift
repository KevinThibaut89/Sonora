import SwiftUI

struct SearchView: View {
    @Environment(SonosStore.self) private var store
    let query: String

    @State private var sections: [SonosStore.SearchSection]?
    @State private var loading = false
    @State private var errorText: String?
    @State private var stack: [MediaItem] = []

    private var term: String { query.trimmingCharacters(in: .whitespaces) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 30) {
                if let item = stack.last {
                    BrowseView(item: item, onOpen: { stack.append($0) }, onBack: { stack.removeLast() })
                } else {
                    header
                    libraryMatches
                    serviceResults
                }
            }
            .padding(.horizontal, 14)
            .padding(.top, 12)
            .padding(.bottom, 32)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlayScrollers()
        }
        .scrollEdgeEffectStyle(.soft, for: .top)
        .task(id: "\(term)|\(store.searchServiceId ?? 0)|\(store.searchService?.linked == true)") {
            stack = []
            guard let s = store.searchService, s.linked else { sections = nil; return }
            try? await Task.sleep(for: .milliseconds(300)) // debounce typing
            guard !Task.isCancelled else { return }
            loading = true
            defer { loading = false }
            do {
                let r = try await store.search(term, in: s.id)
                if !Task.isCancelled { sections = r; errorText = nil }
            } catch {
                if !Task.isCancelled { errorText = error.localizedDescription }
            }
        }
    }

    private var header: some View {
        HStack(spacing: 10) {
            Text(store.searchService.map { "\($0.name)" } ?? "Search").font(.largeTitle.bold())
            // Small spinner only while refreshing results already on screen; the first load shows one in the content.
            if loading && sections != nil { ProgressView().controlSize(.small) }
        }
    }

    // MARK: Local matches

    @ViewBuilder private var libraryMatches: some View {
        let q = term.lowercased()
        let matches = (store.visibleFavorites + store.playlists).filter { $0.title.lowercased().contains(q) }
        if !matches.isEmpty {
            Section_(title: "In Your Sonos Favorites") {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 16) {
                        ForEach(matches) { LibraryTile(item: $0).frame(width: 130) }
                    }
                }
                .scrollClipDisabled()
            }
        }
    }

    // MARK: Service results

    @ViewBuilder private var serviceResults: some View {
        if let s = store.searchService {
            if !s.linked {
                ConnectCard(service: s)
            } else if let errorText {
                Label(errorText, systemImage: "exclamationmark.triangle").foregroundStyle(.secondary)
            } else if let sections {
                if sections.isEmpty {
                    ContentUnavailableView.search(text: term)
                } else {
                    ForEach(sections) { section($0) }
                }
            } else {
                ProgressView().frame(maxWidth: .infinity, minHeight: 200)
            }
        } else {
            Text("Choose a source from the magnifying glass in the search field.")
                .foregroundStyle(.secondary)
        }
    }

    /// Lays a section out by what it mostly contains: song rows, artist circles or tiles.
    @ViewBuilder private func section(_ sec: SonosStore.SearchSection) -> some View {
        let kinds = sec.items.map(\.kind)
        let tracks = kinds.filter { $0 == .track }.count * 2 > kinds.count
        let artists = kinds.filter { $0 == .artist }.count * 2 > kinds.count
        Section_(title: sec.category.title) {
            if tracks {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 320), spacing: 12)], spacing: 4) {
                    ForEach(sec.items.prefix(10), id: \.id) { TrackRow(item: $0) }
                }
            } else if artists {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(alignment: .top, spacing: 18) {
                        ForEach(sec.items, id: \.id) { a in
                            ArtistTile(item: a, size: 120) { stack.append(a) }
                        }
                    }
                }
                .scrollClipDisabled()
            } else {
                MediaGrid(items: sec.items, onOpen: { stack.append($0) })
            }
        }
    }
}

private struct Section_<Content: View>: View {
    let title: String
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title).font(.title2.bold())
            content
        }
    }
}

/// "Connect Spotify" card, including the waiting state while the user signs in.
struct ConnectCard: View {
    @Environment(SonosStore.self) private var store
    let service: MusicService

    var body: some View {
        let waiting = store.linking?.serviceId == service.id
        VStack(alignment: .leading, spacing: 14) {
            Label("Connect \(service.name)", systemImage: "link.circle.fill").font(.title2.bold())
            Text("Sign in once in your browser — the same way the Sonos app links \(service.name). Sonora keeps the sign-in in your Keychain and plays through the \(service.name) account already on your speakers.")
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
            if waiting, let link = store.linking {
                HStack(spacing: 12) {
                    ProgressView().controlSize(.small)
                    Text("Finish signing in in your browser…")
                    if link.showCode { Text(link.code).font(.title3.monospaced().bold()).textSelection(.enabled) }
                    Spacer()
                    Button("Open Again") { if let u = URL(string: link.url) { Platform.open(u) } }
                    Button("Cancel") { store.cancelLinking() }
                }
                .buttonStyle(.glass)
            } else {
                Button("Connect \(service.name)") { store.connect(service) }
                    .buttonStyle(.glassProminent)
                    .controlSize(.large)
            }
        }
        .padding(24)
        .frame(maxWidth: 560, alignment: .leading)
        .glassEffect(Theme.glass, in: .rect(cornerRadius: 20, style: .continuous))
    }
}

struct TrackRow: View {
    @Environment(SonosStore.self) private var store
    let item: MediaItem
    @State private var hovering = false

    private var rowFill: Color {
        if store.selectedMediaId == item.id { return Theme.accent.opacity(0.28) }
        return .white.opacity(hovering ? 0.08 : 0)
    }

    var body: some View {
        HStack(spacing: 6) {
            // Clicks on the row select / play; the ••• button sits outside so it always opens its menu.
            HStack(spacing: 12) {
                ArtworkView(url: item.artURL, placeholderSymbol: item.symbol, cornerRadius: 6)
                    .frame(width: 44, height: 44)
                    .overlay {
                        if hovering {
                            // One click on the artwork's play icon plays; elsewhere it takes a double-click.
                            Button { store.play(item) } label: {
                                ZStack {
                                    RoundedRectangle(cornerRadius: 6).fill(.black.opacity(0.45))
                                    Image(systemName: "play.fill").foregroundStyle(.white)
                                }
                            }
                            .buttonStyle(.plain)
                            .help("Play \(item.title)")
                        }
                    }
                VStack(alignment: .leading, spacing: 2) {
                    Text(item.title).lineLimit(1)
                    Text([item.subtitle, item.album].compactMap { $0 }.joined(separator: " · "))
                        .font(.caption).foregroundStyle(.secondary).lineLimit(1)
                }
                Spacer(minLength: 0)
                if item.durationSecs > 0 {
                    Text(Format.time(Double(item.durationSecs))).font(.caption.monospacedDigit()).foregroundStyle(.tertiary)
                }
            }
            .contentShape(Rectangle())
            .songTapGestures(item)
            Menu {
                QueueMenu(item: item)
            } label: {
                Image(systemName: "ellipsis")
                    .font(.body.weight(.semibold))
                    .frame(width: 30, height: 30)
                    .contentShape(Rectangle())
            }
            #if os(macOS)
            .menuStyle(.button)
            #endif
            .buttonStyle(.plain)
            .menuIndicator(.hidden)
            .fixedSize()
            .help("More actions")
            .accessibilityLabel("More actions for \(item.title)")
            #if os(macOS)
            .opacity(hovering || store.selectedMediaId == item.id ? 1 : 0)
            #endif
        }
        .padding(6)
        .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(rowFill))
        .contentShape(Rectangle())
        .onHover { hovering = $0 }
        .contextMenu { QueueMenu(item: item) }
    }
}

extension View {
    /// Songs: on the Mac a click selects and a double-click plays (like Music); on iOS a tap plays.
    func songTapGestures(_ item: MediaItem) -> some View { modifier(SongTapGestures(item: item)) }
}

private struct SongTapGestures: ViewModifier {
    @Environment(SonosStore.self) private var store
    let item: MediaItem

    func body(content: Content) -> some View {
        #if os(macOS)
        content
            .onTapGesture(count: 2) { store.play(item) }
            .simultaneousGesture(TapGesture().onEnded { store.selectedMediaId = item.id })
        #else
        content.onTapGesture { store.play(item) }
        #endif
    }
}

struct QueueMenu: View {
    @Environment(SonosStore.self) private var store
    let item: MediaItem

    var body: some View {
        Button("Play Now", systemImage: "play.fill") { store.play(item, .playNow) }
        Button("Play Next", systemImage: "text.line.first.and.arrowtriangle.forward") { store.play(item, .playNext) }
        Button("Add to Queue", systemImage: "text.append") { store.play(item, .addToEnd) }
        Divider()
        Button("Replace Queue", systemImage: "arrow.triangle.2.circlepath") { store.play(item, .replaceQueue) }
        MediaLibraryMenu(item: item)
    }
}

struct MediaGrid: View {
    let items: [MediaItem]
    let onOpen: (MediaItem) -> Void

    var body: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 150, maximum: 190), spacing: 18)], spacing: 22) {
            ForEach(items, id: \.id) { MediaTile(item: $0, onOpen: onOpen) }
        }
    }
}

struct MediaTile: View {
    @Environment(SonosStore.self) private var store
    let item: MediaItem
    let onOpen: (MediaItem) -> Void
    @State private var hovering = false

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            ArtworkView(url: item.artURL, placeholderSymbol: item.symbol, cornerRadius: 12, placeholderSeed: item.title)
                .overlay(alignment: .bottomTrailing) {
                    if item.canPlay {
                        Button { store.play(item) } label: {
                            Image(systemName: "play.fill").font(.system(size: 14, weight: .bold)).frame(width: 36, height: 36)
                        }
                        .buttonStyle(.plain)
                        .glassEffect(Theme.glass.interactive(), in: .circle)
                        .padding(8)
                        .opacity(hovering ? 1 : 0)
                        .scaleEffect(hovering ? 1 : 0.7)
                    }
                }
                .shadow(color: .black.opacity(hovering ? 0.3 : 0.12), radius: hovering ? 12 : 5, y: 4)
                .overlay {
                    if store.selectedMediaId == item.id {
                        RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Theme.accent, lineWidth: 3)
                    }
                }
            Text(item.title).font(.callout.weight(.medium)).lineLimit(1)
            if let s = item.subtitle { Text(s).font(.caption).foregroundStyle(.secondary).lineLimit(1) }
        }
        .contentShape(Rectangle())
        .scaleEffect(hovering ? 1.02 : 1)
        .animation(.spring(duration: 0.3, bounce: 0.3), value: hovering)
        .onHover { hovering = $0 }
        .modifier(MediaTileTap(item: item, onOpen: onOpen))
        .contextMenu {
            if item.canPlay { QueueMenu(item: item) } else { MediaLibraryMenu(item: item) }
            if item.canBrowse { Divider(); Button("Open") { onOpen(item) } }
        }
    }
}

/// Contents of an artist, album, playlist or folder from a music service.
struct BrowseView: View {
    @Environment(SonosStore.self) private var store
    let item: MediaItem
    let onOpen: (MediaItem) -> Void
    let onBack: () -> Void

    @State private var children: [MediaItem]?
    @State private var errorText: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            Button { onBack() } label: { Label("Back", systemImage: "chevron.left") }
                .buttonStyle(.glass)
            HStack(alignment: .bottom, spacing: 24) {
                ArtworkView(url: item.artURL, placeholderSymbol: item.symbol, cornerRadius: item.kind == .artist ? 90 : 16)
                    .frame(width: 180, height: 180)
                    .clipShape(item.kind == .artist ? AnyShape(Circle()) : AnyShape(RoundedRectangle(cornerRadius: 16, style: .continuous)))
                    .shadow(color: .black.opacity(0.3), radius: 16, y: 8)
                VStack(alignment: .leading, spacing: 6) {
                    Text(item.kind == .artist ? "Artist" : item.kind == .album ? "Album" : "Playlist")
                        .font(.caption.weight(.semibold)).foregroundStyle(.secondary).textCase(.uppercase)
                    Text(item.title).font(.largeTitle.bold()).lineLimit(2)
                    if let s = item.subtitle { Text(s).font(.title3).foregroundStyle(.secondary) }
                    if item.canPlay {
                        HStack {
                            Button { store.play(item, .playNow) } label: { Label("Play", systemImage: "play.fill") }
                                .buttonStyle(.glassProminent)
                            Button { store.play(item, .addToEnd) } label: { Label("Add to Queue", systemImage: "text.append") }
                                .buttonStyle(.glass)
                        }
                        .controlSize(.large)
                        .padding(.top, 6)
                    }
                }
            }
            if let errorText {
                Label(errorText, systemImage: "exclamationmark.triangle").foregroundStyle(.secondary)
            } else if let kids = children {
                let tracks = kids.filter { $0.kind == .track || $0.kind == .station }
                let containers = kids.filter { $0.kind != .track && $0.kind != .station }
                if !tracks.isEmpty {
                    VStack(spacing: 2) { ForEach(tracks, id: \.id) { TrackRow(item: $0) } }
                }
                if !containers.isEmpty { MediaGrid(items: containers, onOpen: onOpen) }
            } else {
                ProgressView().frame(maxWidth: .infinity, minHeight: 160)
            }
        }
        .task(id: item.id) {
            children = nil
            do { children = try await store.browse(item) } catch { errorText = error.localizedDescription }
        }
    }
}

/// Albums, playlists and folders open on click; songs take a double-click on the Mac.
private struct MediaTileTap: ViewModifier {
    @Environment(SonosStore.self) private var store
    let item: MediaItem
    let onOpen: (MediaItem) -> Void

    func body(content: Content) -> some View {
        if item.canBrowse {
            content.onTapGesture { onOpen(item) }
        } else if item.kind == .track {
            content.songTapGestures(item)
        } else {
            content.onTapGesture { store.play(item) }
        }
    }
}
