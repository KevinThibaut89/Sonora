import SwiftUI

@main
struct SonoraMobileApp: App {
    @State private var store = SonosStore.shared
    @Environment(\.scenePhase) private var phase
    @State private var wasBackgrounded = false

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(store)
                .tint(Theme.controlTint)
                .preferredColorScheme(.dark)
                .onChange(of: phase) { _, new in
                    // Event subscriptions don't survive suspension; refresh when coming back.
                    if new == .background { wasBackgrounded = true }
                    if new == .active, wasBackgrounded {
                        wasBackgrounded = false
                        store.reconnect()
                    }
                }
        }
    }
}
