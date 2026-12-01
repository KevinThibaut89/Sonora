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

