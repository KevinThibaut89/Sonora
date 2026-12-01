import AppKit
import SwiftUI
import UserNotifications

@main
struct SonoraApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @State private var store = SonosStore.shared
    @AppStorage("showMenuBarExtra") private var showMenuBarExtra = true

    var body: some Scene {
        Window("Sonora", id: "main") {
            ContentView()
                .environment(store)
                .tint(Theme.accent)
                .frame(minWidth: 640, minHeight: 500)
        }
        .defaultSize(width: 1180, height: 760)
        .windowToolbarStyle(.unified)
        .commands { PlaybackCommands(store: store) }

        MenuBarExtra(isInserted: $showMenuBarExtra) {
            MenuBarPlayer().environment(store).tint(Theme.accent)
        } label: {
            MenuBarLabel().environment(store)
        }
        .menuBarExtraStyle(.window)

        Settings {
            SettingsView().environment(store).tint(Theme.accent)
        }
    }
}

struct PlaybackCommands: Commands {
    let store: SonosStore

    var body: some Commands {
        CommandMenu("Playback") {
            Button("Play / Pause") { store.togglePlayPause() }
                .keyboardShortcut("p", modifiers: [.command, .option])
            Button("Next Song") { store.next() }
                .keyboardShortcut(.rightArrow, modifiers: .command)
            Button("Previous Song") { store.previous() }
                .keyboardShortcut(.leftArrow, modifiers: .command)
            Button("Shuffle") { if let g = store.selectedGroup { store.toggleShuffle(g) } }
                .keyboardShortcut("s", modifiers: .command)
            Button("Repeat") { if let g = store.selectedGroup { store.cycleRepeat(g) } }
                .keyboardShortcut("r", modifiers: .command)
            Divider()
            Button("Volume Up") { store.adjustVolume(by: 3) }
                .keyboardShortcut(.upArrow, modifiers: .command)
            Button("Volume Down") { store.adjustVolume(by: -3) }
                .keyboardShortcut(.downArrow, modifiers: .command)
            Button("Mute") { store.toggleMute() }
                .keyboardShortcut(.downArrow, modifiers: [.command, .option])
            Divider()
            Button("Pause All Rooms") { store.pauseAll() }
                .keyboardShortcut(".", modifiers: [.command, .shift])
        }
    }
}

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    private var nowPlaying: NowPlayingBridge?

    static func applyDockPolicy(_ showInDock: Bool) {
        NSApp.setActivationPolicy(showInDock ? .regular : .accessory)
        if showInDock { NSApp.activate() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        UserDefaults.standard.register(defaults: ["showInDock": true, "showMenuBarExtra": true])
        if !UserDefaults.standard.bool(forKey: "showInDock") { Self.applyDockPolicy(false) }

        let store = SonosStore.shared
        let bridge = NowPlayingBridge(store: store)
        nowPlaying = bridge
        store.onSelectedGroupChange = { bridge.update($0) }
        store.onTrackChange = { g in Self.notifyTrackChange(g) }
        Hotkeys.install(store)
        #if DEBUG
        DebugSnapshot.scheduleIfRequested()
        #endif

        let ws = NSWorkspace.shared.notificationCenter
        ws.addObserver(forName: NSWorkspace.didWakeNotification, object: nil, queue: .main) { _ in
            MainActor.assumeIsolated { SonosStore.shared.reconnect() }
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        !UserDefaults.standard.bool(forKey: "showMenuBarExtra")
    }

    func applicationWillTerminate(_ notification: Notification) {
        MPNowPlayingInfoCenterReset.clear()
        SonosStore.shared.controller.shutdown()
    }

    private static func notifyTrackChange(_ g: RoomGroup) {
        guard UserDefaults.standard.bool(forKey: "notifyOnTrackChange"), g.playback == .playing,
              !NSApp.isActive, let t = g.track else { return }
        let content = UNMutableNotificationContent()
        content.title = t.title
        content.body = [t.artist ?? t.station, g.name].compactMap { $0 }.joined(separator: " — ")
        let req = UNNotificationRequest(identifier: "track", content: content, trigger: nil)
        UNUserNotificationCenter.current().add(req)
    }
}

import MediaPlayer

enum MPNowPlayingInfoCenterReset {
    @MainActor static func clear() {
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
        MPNowPlayingInfoCenter.default().playbackState = .stopped
    }
}
