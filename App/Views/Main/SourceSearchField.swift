import SwiftUI

/// Toolbar search field. The magnifying glass opens the source menu (like the Sonos app) to
/// pick where to search; focusing the empty field shows recent searches below it (see RecentSearchesDropdown).
struct SourceSearchField: View {
    @Environment(SonosStore.self) private var store
    @Binding var query: String
    var focusTrigger: Int
    /// Mirrors the field's focus, for the recents dropdown hosted by the window.
    @Binding var isFocused: Bool
    /// The recent search picked with the arrow keys.
    @Binding var highlight: Int?
    @FocusState private var focused: Bool

    var body: some View {
        HStack(spacing: 6) {
            Menu {
                Section("Search In") {
                    ForEach(store.searchSources, id: \.id) { s in
                        Toggle(isOn: Binding(get: { store.searchService?.id == s.id }, set: { if $0 { store.searchServiceId = s.id } })) {
                            if let img = store.serviceIcons[s.id] {
                                Label { Text(s.name) } icon: { Image(nsImage: ServiceIcon.menuImage(img)) }
                            } else {
                                Text(s.name)
                            }
                        }
                    }
                }
                SettingsLink { Text("Manage Sources…") }
            } label: {
                HStack(spacing: 4) {
                    if let s = store.searchService {
                        ServiceBadge(service: s, size: 16)
                    } else {
                        Image(systemName: "magnifyingglass")
                    }
                    Image(systemName: "chevron.down").font(.system(size: 7, weight: .bold)).foregroundStyle(.secondary)
                }
            }
            .menuStyle(.button)
            .buttonStyle(.plain)
            .menuIndicator(.hidden)
            .fixedSize()
            .help("Choose where to search")

            TextField("Search \(store.searchService?.name ?? "")", text: $query)
                .textFieldStyle(.plain)
                .focused($focused)
                .onSubmit {
                    if query.isEmpty, let h = highlight, store.recentSearches.indices.contains(h) {
                        query = store.recentSearches[h]
                        highlight = nil
                    }
                    store.addRecentSearch(query)
                }
                .onKeyPress(.downArrow) { moveHighlight(1) }
                .onKeyPress(.upArrow) { moveHighlight(-1) }
                .onExitCommand {
                    if highlight != nil { highlight = nil } else { query = ""; focused = false }
                }

            if !query.isEmpty {
                Button { query = "" } label: { Image(systemName: "xmark.circle.fill") }
                    .buttonStyle(.plain)
                    .foregroundStyle(.secondary)
                    .help("Clear search")
            }
        }
        .padding(.horizontal, 6)
        .frame(maxWidth: .infinity, minHeight: 28, maxHeight: 28)
        .onChange(of: focusTrigger) { focused = true }
        .onChange(of: focused) { isFocused = focused; if !focused { highlight = nil } }
        .onChange(of: isFocused) { if !isFocused && focused { focused = false } }
        .onChange(of: query) { old, new in
            highlight = nil
            // Remember a search once the user pauses on it with results showing.
            guard !new.isEmpty else { return }
            Task {
                try? await Task.sleep(for: .seconds(2))
                if query == new { store.addRecentSearch(new) }
            }
        }
    }

    private func moveHighlight(_ delta: Int) -> KeyPress.Result {
        let n = store.recentSearches.count
        guard query.isEmpty, n > 0 else { return .ignored }
        let next = (highlight ?? -1) + delta
        highlight = next < 0 ? nil : min(next, n - 1)
        return .handled
    }
}

/// Recent searches under the focused, empty search field: click one to search again.
struct RecentSearchesDropdown: View {
    @Environment(SonosStore.self) private var store
    @Binding var highlight: Int?
    let onPick: (String) -> Void
    @State private var hovered: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text("Recent Searches").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                Spacer()
                Button("Clear") { store.clearRecentSearches() }
                    .buttonStyle(.plain)
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            .padding(.horizontal, 12)
            .padding(.top, 10)
            .padding(.bottom, 4)
            ForEach(Array(store.recentSearches.enumerated()), id: \.element) { i, term in
                let active = highlight == i || hovered == term
                HStack(spacing: 10) {
                    Image(systemName: "clock.arrow.circlepath").foregroundStyle(.secondary)
                    Text(term).lineLimit(1)
                    Spacer()
                    if hovered == term {
                        Button { store.removeRecentSearch(term) } label: { Image(systemName: "xmark") }
                            .buttonStyle(.plain)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.secondary)
                            .help("Remove from recent searches")
                    }
                }
                .padding(.horizontal, 12)
                .frame(height: 30)
                .background(active ? Theme.accent.opacity(0.3) : .clear, in: .rect(cornerRadius: 8))
                .contentShape(Rectangle())
                .onHover { hovered = $0 ? term : (hovered == term ? nil : hovered) }
                .onTapGesture { onPick(term) }
            }
        }
        .padding(.horizontal, 6)
        .padding(.bottom, 6)
        .background(Color(white: 0.13).opacity(0.97), in: .rect(cornerRadius: 16))
        .overlay { RoundedRectangle(cornerRadius: 16).strokeBorder(.white.opacity(0.1)) }
        .shadow(color: .black.opacity(0.35), radius: 18, y: 8)
    }
}
