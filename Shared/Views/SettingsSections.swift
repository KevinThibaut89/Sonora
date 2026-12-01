import SwiftUI

/// Music sources Sonora can search and play from.
struct SourcesSettings: View {
    @Environment(SonosStore.self) private var store

    var body: some View {
        Form {
            Section {
                if store.services.isEmpty {
                    Text("Loading your music services…").foregroundStyle(.secondary)
                }
                ForEach(store.services, id: \.id) { s in
                    HStack(spacing: 10) {
                        ServiceBadge(service: s, size: 24)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(s.name)
                            Text(!s.needsSignIn ? "No sign-in needed" : (s.linked ? "Connected" : "Not connected"))
                                .font(.caption)
                                .foregroundStyle(s.linked ? .green : .secondary)
                        }
                        Spacer()
                        if s.needsSignIn {
                            if store.linking?.serviceId == s.id {
                                ProgressView().controlSize(.small)
                                Button("Cancel") { store.cancelLinking() }
                            } else if s.linked {
                                Button("Disconnect", role: .destructive) { store.disconnect(s) }
                            } else {
                                Button("Connect…") { store.connect(s) }
                                    .buttonStyle(.borderedProminent)
                            }
                        }
                        Toggle("Show in search", isOn: Binding(get: { store.isEnabled(s) }, set: { store.setEnabled(s, $0) }))
                            .labelsHidden()
                            .toggleStyle(.switch)
                            .disabled(!s.linked)
                            .help(s.linked ? "Show \(s.name) in the search source menu" : "Connect \(s.name) first")
                    }
                }
            } header: {
                Text("Music Sources")
            } footer: {
                Text("Switched-on sources appear in the search menu. Sonora finds the services your Sonos system already uses; to add another, add it in the Sonos app and save one of its items as a Sonos Favorite.")
                    .font(.caption).foregroundStyle(.secondary)
            }
        }
        .formStyle(.grouped)
        .task { await store.loadServices() }
    }
}


/// Accent swatches plus a custom color well. "System" follows the macOS accent color.
struct AccentPicker: View {
    @State private var custom: Color = Theme.accent

    var body: some View {
        #if os(macOS)
        LabeledContent("Accent color") {
            HStack(spacing: 8) { swatches }
        }
        #else
        VStack(alignment: .leading, spacing: 10) {
            Text("Accent color")
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 34), spacing: 8)], alignment: .leading, spacing: 8) { swatches }
        }
        .padding(.vertical, 4)
        #endif
    }

    @ViewBuilder private var swatches: some View {
        let appearance = Appearance.shared
        ForEach(Appearance.presets) { preset in
            AccentSwatch(preset: preset, selected: appearance.accentHex?.uppercased() == preset.hex?.uppercased()) {
                withAnimation(.smooth) { appearance.accentHex = preset.hex }
            }
        }
        ColorPicker("Custom", selection: $custom, supportsOpacity: false)
            .labelsHidden()
            .help("Custom color")
            .onChange(of: custom) { _, c in
                if let hex = c.hexString, hex != appearance.accentHex { appearance.accentHex = hex }
            }
    }
}

private struct AccentSwatch: View {
    let preset: Appearance.Preset
    let selected: Bool
    let action: () -> Void

    var body: some View {
        let fill: Color = preset.hex.flatMap { Color(hex: $0) } ?? Platform.systemAccent
        Button(action: action) {
            Circle()
                .fill(fill)
                .overlay {
                    if preset.hex == nil {
                        Image(systemName: "gearshape.fill").font(.system(size: 9, weight: .bold)).foregroundStyle(.white)
                    }
                }
                .frame(width: 22, height: 22)
                .padding(3)
                .overlay(Circle().strokeBorder(selected ? Color.primary.opacity(0.6) : .clear, lineWidth: 2))
        }
        .buttonStyle(.plain)
        .help(preset.name)
        .accessibilityLabel(preset.name)
    }
}

