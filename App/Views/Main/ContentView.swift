import SwiftUI

struct ContentView: View {
    @Environment(SonosStore.self) private var store
    @State private var showQueue = Debug.flag("SONORA_DEBUG_QUEUE")
    @AppStorage("nowPlayingExpanded") private var expanded = false
    @AppStorage("animatedBackdrop") private var animatedBackdrop = false
    @State private var query = Debug.value("SONORA_DEBUG_QUERY") ?? ""
    @State private var focusSearch = 0
    @State private var mainWidth: CGFloat = 800
    @State private var shrinking = false
    @State private var toolbarToken = 0
    @State private var settle: Task<Void, Never>?

    private var searching: Bool { !query.trimmingCharacters(in: .whitespaces).isEmpty }


    @AppStorage("libraryPage") private var page: LibraryPage = .home
    @State private var searchFocused = false
    @State private var recentHighlight: Int?
    @State private var hoveringRecents = false
    @State private var searchFrame: CGRect = .zero
    @State private var detailFrame: CGRect = .zero

    private var showsRecents: Bool {
        (searchFocused || hoveringRecents) && query.isEmpty && !store.recentSearches.isEmpty && store.isConnected
    }
    @State private var columns: NavigationSplitViewVisibility = .all
    /// The sidebar is on screen (it also collapses on its own in narrow windows).
    /// (The sidebar slides off screen without changing its own frame, so look at where the detail starts.)
    private var sidebarShown: Bool { detailFrame.minX > 60 }

    private func toggleSidebar() {
        if sidebarShown {
            withAnimation(.spring(duration: 0.35)) { columns = .detailOnly }
        } else if columns == .all {
            // The window came back with the sidebar collapsed (restored or squeezed) while the
            // state still says "all": setting it again would change nothing, so step through hidden.
            columns = .detailOnly
            Task { withAnimation(.spring(duration: 0.35)) { columns = .all } }
        } else {
            withAnimation(.spring(duration: 0.35)) { columns = .all }
        }
    }

    var body: some View {
        NavigationSplitView(columnVisibility: $columns) {
            LibrarySidebar(page: Binding(get: { page }, set: { new in
                page = new
                query = ""
                withAnimation(.spring(duration: 0.4)) { expanded = false }
            }))
            .navigationSplitViewColumnWidth(min: 170, ideal: 200, max: 260)
            .toolbar(removing: .sidebarToggle)
        } detail: {
            detail
                .environment(\.hideSidebar) { if sidebarShown { toggleSidebar() } }
        }
        .onAppear {
            if let p = Debug.value("SONORA_DEBUG_PAGE").flatMap(LibraryPage.init) { page = p }
            if Debug.flag("SONORA_DEBUG_HIDE_SIDEBAR") { columns = .detailOnly }
            if Debug.flag("SONORA_DEBUG_STALE_SIDEBAR") {
                // Hidden on screen while the state says "all", like a restored window.
                columns = .detailOnly
                Task { try? await Task.sleep(for: .seconds(1)); var t = Transaction(); t.disablesAnimations = true; withTransaction(t) { columns = .all } }
            }
            if Debug.flag("SONORA_DEBUG_TOGGLE_SIDEBAR") {
                Task {
                    try? await Task.sleep(for: .seconds(3))
                    print("before toggle: detail", detailFrame, "shown", sidebarShown, "columns", columns); fflush(stdout)
                    toggleSidebar()
                    try? await Task.sleep(for: .seconds(2))
                    print("after toggle: detail", detailFrame, "shown", sidebarShown, "columns", columns); fflush(stdout)
                }
            }
            if Debug.flag("SONORA_DEBUG_FOCUS_SEARCH") {
                Task { try? await Task.sleep(for: .seconds(2)); focusSearch += 1 }
            }
        }
    }

    private var detail: some View {
        ZStack {
            NowPlayingBackdrop(group: store.selectedGroup, allowAnimation: animatedBackdrop && expanded && !searching)
                .overlay(Color.black.opacity(expanded && !searching ? Theme.dim * 0.3 : Theme.dim))
                .animation(.easeInOut(duration: 0.4), value: expanded)
                .ignoresSafeArea()

            VStack(spacing: 10) {
                main
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { new in
                        if new < mainWidth - 0.5 { shrinking = true }
                        mainWidth = new
                        settle?.cancel()
                        settle = Task {
                            try? await Task.sleep(for: .milliseconds(220))
                            guard !Task.isCancelled, shrinking else { return }
                            shrinking = false
                            toolbarToken += 1
                        }
                    }
                if store.isConnected {
                    PlayerBar(expanded: $expanded)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }
            }
            .padding(10)
        }
        .preferredColorScheme(.dark)
        .toolbar {
            // The toolbar lays out before our measured width updates, so while the window shrinks we
            // leave a margin; once resizing settles we refit exactly and re-create the item, which
            // also pulls it back if AppKit had moved it into the overflow menu.
            ToolbarItem(id: "search-\(toolbarToken)", placement: .navigation) {
                // With the sidebar hidden the traffic lights share this toolbar, so leave room for them.
                searchRow
                    .frame(width: max(260, mainWidth - (sidebarShown ? 24 : 96) - (shrinking ? 100 : 0)))
            }
            .sharedBackgroundVisibility(.hidden)
        }
        .toolbar(removing: .title)
        .toolbarBackgroundVisibility(.hidden, for: .windowToolbar)
        .background {
            Button("Find") { focusSearch += 1 }.keyboardShortcut("f").hidden()
            Button("Library") { toggleSidebar() }.keyboardShortcut("s", modifiers: [.control, .command]).hidden()
            Button("Up Next") { showQueue.toggle() }.keyboardShortcut("u", modifiers: [.command, .option]).hidden()
        }
        .overlay(alignment: .bottom) { StatusToast().padding(.bottom, 134) }
        .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { detailFrame = $0 }
        .overlay(alignment: .topLeading) {
            if showsRecents {
                RecentSearchesDropdown(highlight: $recentHighlight) { term in
                    query = term
                    store.addRecentSearch(term)
                    hoveringRecents = false
                }
                .frame(width: max(240, searchFrame.width))
                .onHover { hoveringRecents = $0 }
                .offset(x: searchFrame.minX - detailFrame.minX, y: max(4, searchFrame.maxY - detailFrame.minY + 6))
                .transition(.opacity.combined(with: .scale(scale: 0.98, anchor: .top)))
            }
        }
        .animation(.easeOut(duration: 0.15), value: showsRecents)
        .onChange(of: sidebarShown) {
            // Refit the search field once the sidebar has finished moving (see the toolbar note).
            settle?.cancel()
            settle = Task {
                try? await Task.sleep(for: .milliseconds(400))
                guard !Task.isCancelled else { return }
                toolbarToken += 1
            }
        }
        .libraryPresenter()
        .onChange(of: store.focusSearchToken) { focusSearch += 1 }
        .navigationTitle(store.selectedGroup?.name ?? "Sonora")
    }

    /// Search field + Up Next, hosted in the native toolbar (see WindowSearchToolbar).
    private var searchRow: some View {
        HStack(spacing: 10) {
            Button(action: toggleSidebar) {
                Image(systemName: "sidebar.left").frame(width: 34, height: 34)
            }
            .buttonStyle(.plain)
            .glassEffect(.regular.interactive(), in: .circle)
            .help(sidebarShown ? "Hide Library (⌃⌘S)" : "Show Library (⌃⌘S)")
            SourceSearchField(query: $query, focusTrigger: focusSearch, isFocused: $searchFocused, highlight: $recentHighlight)
                .padding(.horizontal, 8)
                .frame(height: 34)
                .glassEffect(Theme.glass.interactive(), in: .capsule)
                .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { searchFrame = $0 }
            Button { showQueue.toggle() } label: {
                Image(systemName: "list.bullet").frame(width: 34, height: 34)
            }
            .buttonStyle(.plain)
            .glassEffect(showQueue ? .regular.tint(Theme.accent.opacity(0.3)).interactive() : .regular.interactive(), in: .circle)
            .help("Up Next (⌥⌘U)")
            .popover(isPresented: $showQueue, arrowEdge: .bottom) { QueueCard() }
        }
        .padding(.trailing, 2)
        .opacity(store.isConnected ? 1 : 0)
    }

    @ViewBuilder private var main: some View {
        if searching, store.isConnected {
            SearchView(query: query)
        } else {
            switch store.household.status {
            case .connected where store.selectedGroup != nil:
                if expanded {
                    NowPlayingView(group: store.selectedGroup!, showControls: false)
                        .transition(.opacity.combined(with: .scale(scale: 0.97)))
                } else {
                    Group {
                        switch page {
                        case .home: HomeView()
                        case .playlists: PlaylistsView()
                        default: CollectionView(page: page)
                        }
                    }
                    .transition(.opacity)
                }
            case .unreachable:
                ContentUnavailableView {
                    Label("Can't Find Your Speakers", systemImage: "hifispeaker.badge.exclamationmark")
                } description: {
                    Text("Make sure this Mac is on the same network as your Sonos system.")
                } actions: {
                    Button("Try Again") { store.reconnect() }
                        .buttonStyle(.glassProminent)
                }
            default:
                VStack(spacing: 16) {
                    ProgressView().controlSize(.large)
                    Text("Looking for speakers…").font(.title3).foregroundStyle(.secondary)
                }
            }
        }
    }

}

/// Home and the user's library, like Music's sidebar.
struct LibrarySidebar: View {
    @Environment(SonosStore.self) private var store
    @Binding var page: LibraryPage

    var body: some View {
        List(selection: Binding<LibraryPage?>(get: { page }, set: { if let p = $0 { page = p } })) {
            Label(LibraryPage.home.title, systemImage: LibraryPage.home.symbol).tag(LibraryPage.home)
            Section("Library") {
                ForEach(LibraryPage.library) { p in
                    Label(p.title, systemImage: p.symbol).tag(p)
                }
            }
        }
        .listStyle(.sidebar)
    }
}
