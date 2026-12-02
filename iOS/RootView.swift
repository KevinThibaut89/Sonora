import SwiftUI

/// Tabs (sidebar on iPad), a mini player above the tab bar, and a full Now Playing sheet.
struct RootView: View {
    @Environment(SonosStore.self) private var store
    @State private var tab: AppTab = .home
    @State private var showNowPlaying = false
    @State private var query = ""

    enum AppTab: Hashable { case home, library, rooms, search }

    var body: some View {
        TabView(selection: $tab) {
            Tab("Home", systemImage: "house.fill", value: AppTab.home) {
                NavigationStack { HomeScreen() }
            }
            Tab("Library", systemImage: "music.note.square.stack.fill", value: AppTab.library) {
                NavigationStack { LibraryScreen() }
            }
            Tab("Rooms", systemImage: "hifispeaker.2.fill", value: AppTab.rooms) {
                NavigationStack { RoomsScreen(onOpen: { showNowPlaying = true }) }
            }
            Tab(value: AppTab.search, role: .search) {
                NavigationStack { SearchScreen(query: $query) }
            }
        }
        .tabViewStyle(.sidebarAdaptable)
        .tabBarMinimizeBehavior(.onScrollDown)
        .tabViewBottomAccessory {
            MiniPlayer { showNowPlaying = true }
        }
        .sheet(isPresented: $showNowPlaying) {
            NowPlayingScreen()
                .presentationDragIndicator(.visible)
        }
        .overlay(alignment: .bottom) { StatusToast().padding(.bottom, 120) }
        .libraryPresenter()
        .onChange(of: store.focusSearchToken) { tab = .search }
    }
}

/// Backdrop shared by the screens: the artwork-tinted gradient, dimmed for legibility.
struct ScreenBackdrop: View {
    @Environment(SonosStore.self) private var store

    var body: some View {
        // A touch darker than the setting on iPhone: lists sit directly on the background.
        NowPlayingBackdrop(group: store.selectedGroup)
            .overlay(Color.black.opacity(min(0.85, Theme.dim + 0.12)))
            .ignoresSafeArea()
    }
}

// MARK: - Mini player

struct MiniPlayer: View {
    @Environment(SonosStore.self) private var store
    let open: () -> Void

    var body: some View {
        if let g = store.selectedGroup, store.isConnected {
            HStack(spacing: 10) {
                // The tab bar accessory needs a real button to open the player.
                Button(action: open) {
                    HStack(spacing: 10) {
                        ArtworkView(url: g.track?.artURL, placeholderSymbol: g.source == .radio ? "antenna.radiowaves.left.and.right" : "music.note",
                                    cornerRadius: 6, placeholderSeed: g.track?.station ?? g.track?.title)
                            .frame(width: 32, height: 32)
                        VStack(alignment: .leading, spacing: 0) {
                            Text(g.track?.title ?? "Nothing Playing").font(.subheadline.weight(.semibold)).lineLimit(1)
                            Text(g.name).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                        }
                        Spacer(minLength: 0)
                    }
                    .contentShape(Rectangle())
                }
                .accessibilityLabel("Now Playing: \(g.track?.title ?? "nothing")")
                Button { store.togglePlayPause(g) } label: {
                    Image(systemName: g.isPlaying ? (g.isLive ? "stop.fill" : "pause.fill") : "play.fill")
                        .contentTransition(.symbolEffect(.replace))
                        .font(.title3)
                        .frame(width: 36, height: 36)
                }
                .disabled(g.track == nil)
                Button { store.next(g) } label: {
                    Image(systemName: "forward.fill").font(.body).frame(width: 32, height: 36)
                }
                .disabled(!g.canSkip)
            }
            .buttonStyle(.plain)
            .padding(.horizontal, 14)
        } else {
            HStack(spacing: 8) {
                ProgressView().controlSize(.small)
                Text(store.household.status == .unreachable ? "Can't reach your speakers" : "Looking for speakers…")
                    .font(.subheadline).foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity)
        }
    }
}

// MARK: - Home

struct HomeScreen: View {
    @Environment(SonosStore.self) private var store
    @State private var showSettings = false

    var body: some View {
        HomeView()
            .background(ScreenBackdrop())
            .navigationTitle("Sonora")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { showSettings = true } label: { Image(systemName: "gearshape") }
                        .accessibilityLabel("Settings")
                }
            }
            .sheet(isPresented: $showSettings) { SettingsScreen() }
            .refreshable { await store.loadLibrary() }
    }
}

// MARK: - Library

struct LibraryScreen: View {
    var body: some View {
        List {
            ForEach(LibraryPage.library) { p in
                NavigationLink(value: p) {
                    Label(p.title, systemImage: p.symbol).font(.title3)
                }
                .listRowBackground(Color.clear)
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .background(ScreenBackdrop())
        .navigationTitle("Library")
        .navigationDestination(for: LibraryPage.self) { p in
            Group {
                if p == .playlists { PlaylistsView() } else { CollectionView(page: p) }
            }
            .background(ScreenBackdrop())
            .navigationTitle(p.title)
        }
    }
}

// MARK: - Search

struct SearchScreen: View {
    @Environment(SonosStore.self) private var store
    @Binding var query: String

    /// iOS 26 puts the field in the tab bar for the Search tab; iOS 27 no longer shows it there
    /// on its own, so keep it pinned under the title.
    private static var fieldPlacement: SearchFieldPlacement {
        if #available(iOS 27.0, *) { .navigationBarDrawer(displayMode: .always) } else { .automatic }
    }

    var body: some View {
        Group {
            if query.trimmingCharacters(in: .whitespaces).isEmpty {
                List {
                    Section("Search In") {
                        ForEach(store.searchSources, id: \.id) { s in
                            Button { store.searchServiceId = s.id } label: {
                                HStack(spacing: 12) {
                                    ServiceBadge(service: s, size: 26)
                                    Text(s.name).foregroundStyle(.primary)
                                    Spacer()
                                    if store.searchService?.id == s.id { Image(systemName: "checkmark").foregroundStyle(Theme.accent) }
                                }
                            }
                        }
                    }
                }
                .scrollContentBackground(.hidden)
            } else {
                SearchView(query: query)
            }
        }
        .background(ScreenBackdrop())
        .navigationTitle("Search")
        .searchable(text: $query, placement: Self.fieldPlacement, prompt: Text("Search \(store.searchService?.name ?? "")"))
        // Recent searches drop down under the field while it's active and empty (like the Mac).
        .searchSuggestions {
            if query.isEmpty && !store.recentSearches.isEmpty {
                Section {
                    ForEach(store.recentSearches, id: \.self) { r in
                        Label(r, systemImage: "clock.arrow.circlepath")
                            .searchCompletion(r)
                            .contextMenu {
                                Button("Remove", systemImage: "xmark", role: .destructive) { store.removeRecentSearch(r) }
                            }
                    }
                } header: {
                    HStack {
                        Text("Recent Searches")
                        Spacer()
                        Button("Clear") { store.clearRecentSearches() }.font(.subheadline)
                    }
                }
            }
        }
        .onSubmit(of: .search) { store.addRecentSearch(query) }
        .onChange(of: query) { _, new in
            // Remember a search once the user pauses on it (as on the Mac).
            guard !new.isEmpty else { return }
            Task {
                try? await Task.sleep(for: .seconds(2))
                if query == new { store.addRecentSearch(new) }
            }
        }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    ForEach(store.searchSources, id: \.id) { s in
                        Button { store.searchServiceId = s.id } label: {
                            if store.searchService?.id == s.id { Label(s.name, systemImage: "checkmark") } else { Text(s.name) }
                        }
                    }
                } label: {
                    if let s = store.searchService { ServiceBadge(service: s, size: 24) } else { Image(systemName: "music.note.house") }
                }
                .accessibilityLabel("Search source")
            }
        }
    }
}

// MARK: - Settings

struct SettingsScreen: View {
    @Environment(SonosStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                Section("Appearance") { AppearanceSettings() }
                Section {
                    NavigationLink("Music Sources") { SourcesSettings().navigationTitle("Music Sources") }
                }
                Section("Network") {
                    LabeledContent("Speakers", value: "\(store.players.count)")
                    LabeledContent("Updates", value: store.household.liveEvents ? "Live" : "Polling")
                    Button("Reconnect") { store.reconnect() }
                }
            }
            .navigationTitle("Settings")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
    }
}
