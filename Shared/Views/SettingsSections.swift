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


/// Background, dimming, glass and accent — the whole look in one place.
struct AppearanceSettings: View {
    @AppStorage("animatedBackdrop") private var animatedBackdrop = false

    var body: some View {
        let a = Appearance.shared
        VStack(alignment: .leading, spacing: 10) {
            Text("Background")
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 84), spacing: 10)], alignment: .leading, spacing: 10) {
                ForEach(BackdropStyle.allCases) { style in
                    BackdropSwatch(style: style, selected: a.backdrop == style) {
                        withAnimation(.smooth) { a.backdrop = style }
                    }
                }
            }
        }
        .padding(.vertical, 4)
        LabeledContent("Dim background") {
            HStack {
                Slider(value: Binding(get: { a.dim }, set: { a.dim = $0 }), in: 0...0.7)
                Text("\(Int((a.dim * 100).rounded()))%").monospacedDigit().foregroundStyle(.secondary).frame(width: 40, alignment: .trailing)
            }
            .frame(maxWidth: 260)
        }
        Picker("Glass", selection: Binding(get: { a.glassStyle }, set: { a.glassStyle = $0 })) {
            ForEach(GlassStyle.allCases) { Text($0.title).tag($0) }
        }
        .pickerStyle(.segmented)
        AccentPicker()
        Toggle(isOn: $animatedBackdrop) {
            Text("Animated background")
            Text("Lets the background colors drift in the expanded Now Playing view. Uses more battery.")
        }
    }
}

/// A small preview of a background style.
private struct BackdropSwatch: View {
    let style: BackdropStyle
    let selected: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 5) {
                preview
                    .frame(height: 48)
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .strokeBorder(selected ? Theme.accent : Color.primary.opacity(0.12), lineWidth: selected ? 2.5 : 0.5)
                    )
                Text(style.title).font(.caption).lineLimit(1).foregroundStyle(selected ? .primary : .secondary)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(style.title)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }

    @ViewBuilder private var preview: some View {
        switch style {
        case .artwork:
            ZStack {
                MeshBackdrop(colors: Palette.fallback, animated: false)
                Image(systemName: "music.note").font(.title3).foregroundStyle(.white.opacity(0.85))
            }
        case .blurredArtwork:
            ZStack {
                MeshBackdrop(colors: Palette.fallback, animated: false).blur(radius: 6)
                Image(systemName: "photo").font(.title3).foregroundStyle(.white.opacity(0.85))
            }
        case .black:
            Color.black
        default:
            MeshBackdrop(colors: style.palette ?? Palette.fallback, animated: false)
        }
    }
}
