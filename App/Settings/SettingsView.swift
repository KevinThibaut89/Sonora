import KeyboardShortcuts
import ServiceManagement
import SwiftUI
import UserNotifications

struct SettingsView: View {
    @State private var tab = Debug.value("SONORA_DEBUG_SETTINGS") ?? "General"

    var body: some View {
        TabView(selection: $tab) {
            Tab("General", systemImage: "gearshape", value: "General") { GeneralSettings() }
            Tab("Sources", systemImage: "music.note.house", value: "Sources") { SourcesSettings() }
            Tab("Shortcuts", systemImage: "command", value: "Shortcuts") { ShortcutSettings() }
            Tab("Network", systemImage: "network", value: "Network") { NetworkSettings() }
        }
        .frame(width: 600)
        .scenePadding()
    }
}

private struct GeneralSettings: View {
    @AppStorage("showInDock") private var showInDock = true
    @AppStorage("showMenuBarExtra") private var showMenuBarExtra = true
    @AppStorage("notifyOnTrackChange") private var notify = false
    @AppStorage("animatedBackdrop") private var animatedBackdrop = false
    @State private var launchAtLogin = SMAppService.mainApp.status == .enabled

    var body: some View {
        Form {
            Section("Appearance") {
                AccentPicker()
                Toggle(isOn: $animatedBackdrop) {
                    Text("Animated background")
                    Text("Lets the artwork colors drift in the expanded Now Playing view. Uses more battery.")
                }
            }
            Toggle("Open at login", isOn: $launchAtLogin)
                .onChange(of: launchAtLogin) { _, on in
                    do {
                        if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
                    } catch {
                        launchAtLogin = SMAppService.mainApp.status == .enabled
                    }
                }
            Toggle("Show in menu bar", isOn: $showMenuBarExtra)
            Toggle("Show in Dock", isOn: $showInDock)
                .disabled(!showMenuBarExtra)
                .onChange(of: showInDock) { _, on in AppDelegate.applyDockPolicy(on) }
            Toggle("Notify when the song changes", isOn: $notify)
                .onChange(of: notify) { _, on in
                    if on { UNUserNotificationCenter.current().requestAuthorization(options: [.alert]) { _, _ in } }
                }
        }
        .formStyle(.grouped)
    }
}

/// Music sources Sonora can search and play from.
private struct SourcesSettings: View {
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

private struct ShortcutSettings: View {
    var body: some View {
        Form {
            Section {
                KeyboardShortcuts.Recorder("Play / Pause", name: .playPause)
                KeyboardShortcuts.Recorder("Next Song", name: .nextTrack)
                KeyboardShortcuts.Recorder("Previous Song", name: .previousTrack)
                KeyboardShortcuts.Recorder("Volume Up", name: .volumeUp)
                KeyboardShortcuts.Recorder("Volume Down", name: .volumeDown)
                KeyboardShortcuts.Recorder("Mute", name: .toggleMute)
            } footer: {
                Text("These work everywhere, even when Sonora is in the background. Media keys control the selected room too.")
                    .font(.caption).foregroundStyle(.secondary)
            }
        }
        .formStyle(.grouped)
    }
}

private struct NetworkSettings: View {
    @Environment(SonosStore.self) private var store

    var body: some View {
        Form {
            LabeledContent("Speakers") { Text("\(store.players.count)") }
            LabeledContent("Updates") {
                Label(store.household.liveEvents ? "Live" : "Polling every 2 s",
                      systemImage: store.household.liveEvents ? "bolt.fill" : "arrow.triangle.2.circlepath")
                    .foregroundStyle(store.household.liveEvents ? .green : .orange)
            }
            if !store.household.liveEvents && store.isConnected {
                Text("Your speakers can't send live updates to this Mac, which usually means a firewall between network segments (VLANs). Allow TCP port 3400 from your speakers to this Mac for instant updates. Everything still works without it.")
                    .font(.callout).foregroundStyle(.secondary)
            }
            ForEach(store.players) { p in
                LabeledContent(p.name) { Text("\(p.model) · \(p.ip)").foregroundStyle(.secondary) }
            }
            Button("Reconnect") { store.reconnect() }
        }
        .formStyle(.grouped)
    }
}

/// Accent swatches plus a custom color well. "System" follows the macOS accent color.
private struct AccentPicker: View {
    @State private var custom: Color = Theme.accent

    var body: some View {
        let appearance = Appearance.shared
        LabeledContent("Accent color") {
            HStack(spacing: 8) {
                ForEach(Appearance.presets) { preset in
                    let selected = appearance.accentHex?.uppercased() == preset.hex?.uppercased()
                    Button {
                        withAnimation(.smooth) { appearance.accentHex = preset.hex }
                    } label: {
                        Circle()
                            .fill(preset.hex.flatMap(Color.init(hex:)) ?? Color(nsColor: .controlAccentColor))
                            .overlay {
                                if preset.hex == nil {
                                    Image(systemName: "gearshape.fill").font(.system(size: 9, weight: .bold)).foregroundStyle(.white)
                                }
                            }
                            .frame(width: 20, height: 20)
                            .padding(3)
                            .overlay(Circle().strokeBorder(selected ? Color.primary.opacity(0.6) : .clear, lineWidth: 2))
                    }
                    .buttonStyle(.plain)
                    .help(preset.name)
                }
                ColorPicker("Custom", selection: $custom, supportsOpacity: false)
                    .labelsHidden()
                    .help("Custom color")
                    .onChange(of: custom) { _, c in
                        if let hex = c.hexString, hex != appearance.accentHex { appearance.accentHex = hex }
                    }
            }
        }
    }
}
