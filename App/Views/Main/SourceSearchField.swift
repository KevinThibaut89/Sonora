import SwiftUI

/// Toolbar search field. The magnifying glass opens the source menu (like the Sonos app):
/// pick where to search, and jump back to recent searches.
struct SourceSearchField: View {
    @Environment(SonosStore.self) private var store
    @Binding var query: String
    var focusTrigger: Int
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
                if !store.recentSearches.isEmpty {
                    Section("Recent Searches") {
                        ForEach(store.recentSearches, id: \.self) { r in
                            Button(r) { query = r }
                        }
                    }
                    Button("Clear Recent Searches") { store.clearRecentSearches() }
                }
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
                .onSubmit { store.addRecentSearch(query) }
                .onExitCommand { query = ""; focused = false }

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
        .onChange(of: query) { old, new in
            // Remember a search once the user pauses on it with results showing.
            guard !new.isEmpty else { return }
            Task {
                try? await Task.sleep(for: .seconds(2))
                if query == new { store.addRecentSearch(new) }
            }
        }
    }
}
