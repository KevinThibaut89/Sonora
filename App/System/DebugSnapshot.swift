import AppKit
import SwiftUI

/// Debug-only launch overrides (used by scripts/shot.sh); always off in Release builds.
enum Debug {
    static func value(_ key: String) -> String? {
        #if DEBUG
        return ProcessInfo.processInfo.environment[key]
        #else
        return nil
        #endif
    }

    static func flag(_ key: String) -> Bool { value(key) != nil }
}

#if DEBUG

/// Debug aid: `SONORA_SNAPSHOT=/path/prefix` makes the app write PNGs of its own windows
/// a few seconds after launch (no Screen Recording permission needed).
@MainActor
enum DebugSnapshot {
    /// Captures this app's own window as composited on screen (glass included). Uses the
    /// window-server call by symbol because the SDK marks it unavailable; own windows need no permission.
    static func captureOwnWindow(_ window: NSWindow, to path: String) -> Bool {
        typealias Fn = @convention(c) (CGRect, UInt32, UInt32, UInt32) -> Unmanaged<CGImage>?
        guard let sym = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "CGWindowListCreateImage") else { return false }
        let fn = unsafeBitCast(sym, to: Fn.self)
        // kCGWindowListOptionIncludingWindow = 1 << 3, kCGWindowImageBoundsIgnoreFraming = 1 << 0
        guard let img = fn(.null, 1 << 3, UInt32(window.windowNumber), 1 << 0)?.takeRetainedValue() else { return false }
        let rep = NSBitmapImageRep(cgImage: img)
        return (try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: path))) != nil
    }

    static func scheduleIfRequested() {
        if ProcessInfo.processInfo.environment["SONORA_LOG_TOOLBAR"] != nil {
            DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
                for w in NSApp.windows where w.isVisible {
                    print("window", w.title, "width", w.frame.width, "height", w.frame.height)
                    if let b = w.standardWindowButton(.closeButton), let z = w.standardWindowButton(.zoomButton) {
                        let rb = b.convert(b.bounds, to: nil), rz = z.convert(z.bounds, to: nil)
                        print("  traffic lights from x", Int(rb.minX), "to", Int(rz.maxX), "center y from top", Int(w.frame.height - rb.midY))
                    }
                    for item in w.toolbar?.items ?? [] {
                        print("  item", item.itemIdentifier.rawValue, "view width", item.view?.frame.width ?? -1)
                    }
                    func walk(_ v: NSView, _ depth: Int) {
                        let name = String(describing: type(of: v))
                        if name.contains("TextField") || v is NSTextView {
                            let r = v.convert(v.bounds, to: nil)
                            print("  \(name) x", Int(r.minX), "center y from top", Int(w.frame.height - r.midY), "width", Int(r.width))
                        }
                        for c in v.subviews { walk(c, depth + 1) }
                    }
                    if let root = w.contentView?.superview { walk(root, 0) }
                }
                fflush(stdout)
            }
        }
        if ProcessInfo.processInfo.environment["SONORA_DEBUG_SETTINGS"] != nil {
            DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                UserDefaults.standard.set("Sources", forKey: "debugSettingsTab")
                NSApp.sendAction(Selector(("showSettingsWindow:")), to: nil, from: nil)
            }
        }
        if ProcessInfo.processInfo.environment["SONORA_DEBUG_APPEARANCE"] != nil {
            DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                let view = Form { Section("Appearance") { AppearanceSettings() } }.formStyle(.grouped).frame(width: 560, height: 520)
                let w = NSWindow(contentViewController: NSHostingController(rootView: view.tint(Theme.accent)))
                w.title = "AppearanceDebug"
                w.styleMask = [.titled]
                w.setFrameOrigin(NSPoint(x: 60, y: 60))
                w.makeKeyAndOrderFront(nil)
            }
        }
        if ProcessInfo.processInfo.environment["SONORA_DEBUG_MENUBAR"] != nil {
            // Shows the menu bar popup's content in a normal window so it can be captured.
            DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                let host = NSHostingController(rootView: MenuBarPlayer().environment(SonosStore.shared).tint(Theme.accent))
                let w = NSWindow(contentViewController: host)
                w.title = "MenuBarDebug"
                w.styleMask = [.titled]
                w.setFrameOrigin(NSPoint(x: 40, y: 40))
                w.makeKeyAndOrderFront(nil)
            }
        }
        if let size = ProcessInfo.processInfo.environment["SONORA_WINDOW_SIZE"] {
            let parts = size.split(separator: "x").compactMap { Double($0) }
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
                if parts.count == 2, let w = NSApp.windows.first(where: { $0.isVisible && $0.frame.width > 400 }) {
                    w.setContentSize(NSSize(width: parts[0], height: parts[1]))
                }
            }
        }
        if let size = ProcessInfo.processInfo.environment["SONORA_WINDOW_RESIZE"] {
            // Simulates the user dragging the window smaller after launch.
            let parts = size.split(separator: "x").compactMap { Double($0) }
            // Step like a live drag rather than jumping.
            for i in 1...30 {
                DispatchQueue.main.asyncAfter(deadline: .now() + 3.0 + Double(i) * 0.03) {
                    guard parts.count == 2, let w = NSApp.windows.first(where: { $0.isVisible && $0.frame.width > 400 }) else { return }
                    let from = w.contentLayoutRect.size
                    let t = 1.0 / Double(31 - i)
                    w.setContentSize(NSSize(width: from.width + (parts[0] - from.width) * t, height: from.height + (parts[1] - from.height) * t))
                }
            }
        }
        if let path = ProcessInfo.processInfo.environment["SONORA_CAPTURE"] {
            let delay = Double(ProcessInfo.processInfo.environment["SONORA_CAPTURE_DELAY"] ?? "") ?? 6
            // A capture run must not react to the user's own clicks while it is on screen.
            for i in 0..<Int(delay * 10) {
                DispatchQueue.main.asyncAfter(deadline: .now() + Double(i) * 0.1) {
                    for w in NSApp.windows { w.ignoresMouseEvents = true }
                }
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
                // Main window to `path`; popovers and other panels to path-1.png, path-2.png …
                let visible = NSApp.windows.filter { $0.isVisible && $0.frame.width > 120 && $0.frame.height > 60 }
                var extra = 0
                for w in visible.sorted(by: { $0.frame.width > $1.frame.width }) {
                    let target = extra == 0 ? path : path.replacingOccurrences(of: ".png", with: "-\(extra).png")
                    print("capture:", target, captureOwnWindow(w, to: target))
                    extra += 1
                }
                fflush(stdout)
                if ProcessInfo.processInfo.environment["SONORA_CAPTURE_QUIT"] != nil { exit(0) }
            }
        }
        guard let prefix = ProcessInfo.processInfo.environment["SONORA_SNAPSHOT"] else { return }
        let delay = Double(ProcessInfo.processInfo.environment["SONORA_SNAPSHOT_DELAY"] ?? "") ?? 6
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
            for (i, window) in NSApp.windows.enumerated() where window.isVisible {
                guard let view = window.contentView?.superview ?? window.contentView else { continue }
                guard let rep = view.bitmapImageRepForCachingDisplay(in: view.bounds) else { continue }
                view.cacheDisplay(in: view.bounds, to: rep)
                let name = window.title.isEmpty ? "window\(i)" : window.title
                try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: "\(prefix)-\(name).png"))
            }
        }
    }
}
#endif
