#if os(macOS)
import AppKit
import SwiftUI

/// Forces the slim overlay scroll bars (visible only while scrolling) on the enclosing
/// scroll view, even when macOS would show permanent legacy scroll bars for a mouse.
struct OverlayScrollers: NSViewRepresentable {
    func makeNSView(context: Context) -> ProbeView { ProbeView() }
    func updateNSView(_ view: ProbeView, context: Context) { view.apply() }

    final class ProbeView: NSView {
        private var observer: NSObjectProtocol?

        override func viewDidMoveToWindow() {
            super.viewDidMoveToWindow()
            apply()
            guard observer == nil else { return }
            // The system flips the style back when a mouse is (dis)connected; re-assert it.
            observer = NotificationCenter.default.addObserver(
                forName: NSScroller.preferredScrollerStyleDidChangeNotification, object: nil, queue: .main
            ) { [weak self] _ in
                MainActor.assumeIsolated { self?.apply() }
            }
        }

        func apply() {
            DispatchQueue.main.async { [weak self] in
                guard let scroll = self?.enclosingScrollView ?? self?.findScrollView() else { return }
                scroll.scrollerStyle = .overlay
                scroll.scrollerKnobStyle = .light
                scroll.autohidesScrollers = true
            }
        }

        private func findScrollView() -> NSScrollView? {
            var v: NSView? = superview
            while let cur = v {
                if let s = cur as? NSScrollView { return s }
                v = cur.superview
            }
            return nil
        }

        override func viewWillMove(toWindow newWindow: NSWindow?) {
            super.viewWillMove(toWindow: newWindow)
            if newWindow == nil, let observer {
                NotificationCenter.default.removeObserver(observer)
                self.observer = nil
            }
        }
    }
}

extension View {
    /// Slim, auto-hiding scroll bars inside this scrollable content.
    func overlayScrollers() -> some View {
        background(OverlayScrollers().frame(width: 0, height: 0))
    }
}

#endif
