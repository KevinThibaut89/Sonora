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


    var body: some View {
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
                searchRow
                    .frame(width: max(220, mainWidth - 96 - (shrinking ? 100 : 0)))
            }
            .sharedBackgroundVisibility(.hidden)
        }
        .toolbar(removing: .title)
        .toolbarBackgroundVisibility(.hidden, for: .windowToolbar)
        .background {
            Button("Find") { focusSearch += 1 }.keyboardShortcut("f").hidden()
            Button("Up Next") { showQueue.toggle() }.keyboardShortcut("u", modifiers: [.command, .option]).hidden()
        }
        .overlay(alignment: .bottom) { ErrorToast().padding(.bottom, 110) }
        .navigationTitle(store.selectedGroup?.name ?? "Sonora")
    }

    /// Search field + Up Next, hosted in the native toolbar (see WindowSearchToolbar).
    private var searchRow: some View {
        HStack(spacing: 10) {
            SourceSearchField(query: $query, focusTrigger: focusSearch)
                .padding(.horizontal, 8)
                .frame(height: 34)
                .glassEffect(Theme.glass.interactive(), in: .capsule)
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
                    HomeView()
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

struct ErrorToast: View {
    @Environment(SonosStore.self) private var store

    var body: some View {
        if let msg = store.errorMessage {
            Label(msg, systemImage: "exclamationmark.triangle.fill")
                .font(.callout)
                .padding(.horizontal, 16).padding(.vertical, 10)
                .glassEffect(Theme.glass.tint(.red.opacity(0.2)), in: .capsule)
                .padding(.bottom, 24)
                .transition(.move(edge: .bottom).combined(with: .opacity))
                .onTapGesture { store.errorMessage = nil }
        }
    }
}
