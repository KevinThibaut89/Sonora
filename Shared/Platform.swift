import SwiftUI

#if os(macOS)
import AppKit
public typealias PlatformImage = NSImage
typealias PlatformColor = NSColor
#else
import UIKit
public typealias PlatformImage = UIImage
typealias PlatformColor = UIColor
#endif

extension Image {
    init(platformImage: PlatformImage) {
        #if os(macOS)
        self.init(nsImage: platformImage)
        #else
        self.init(uiImage: platformImage)
        #endif
    }
}

extension PlatformImage {
    var cgImageRef: CGImage? {
        #if os(macOS)
        cgImage(forProposedRect: nil, context: nil, hints: nil)
        #else
        cgImage
        #endif
    }
}

enum Platform {
    static var isMac: Bool {
        #if os(macOS)
        true
        #else
        false
        #endif
    }

    /// Opens a URL in the user's browser.
    @MainActor static func open(_ url: URL) {
        #if os(macOS)
        NSWorkspace.shared.open(url)
        #else
        UIApplication.shared.open(url)
        #endif
    }

    /// A light tick when a slider hits its end.
    @MainActor static func edgeHaptic() {
        #if os(macOS)
        NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
        #else
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        #endif
    }

    static var systemAccent: Color {
        #if os(macOS)
        Color(nsColor: .controlAccentColor)
        #else
        // iOS has no user accent; `Color.accentColor` would resolve to the app's own tint, and
        // the app tints itself with this colour, so it came out white.
        Color(uiColor: .systemBlue)
        #endif
    }

    /// Draws `image` into a square with rounded corners.
    static func roundedSquare(_ image: PlatformImage, side: CGFloat, radius: CGFloat) -> PlatformImage {
        #if os(macOS)
        let out = NSImage(size: NSSize(width: side, height: side))
        out.lockFocus()
        NSBezierPath(roundedRect: NSRect(x: 0, y: 0, width: side, height: side), xRadius: radius, yRadius: radius).addClip()
        image.draw(in: NSRect(x: 0, y: 0, width: side, height: side), from: .zero, operation: .sourceOver, fraction: 1)
        out.unlockFocus()
        return out
        #else
        let r = UIGraphicsImageRenderer(size: CGSize(width: side, height: side))
        return r.image { _ in
            UIBezierPath(roundedRect: CGRect(x: 0, y: 0, width: side, height: side), cornerRadius: radius).addClip()
            image.draw(in: CGRect(x: 0, y: 0, width: side, height: side))
        }
        #endif
    }

    /// Menu-sized (16 pt) copy of an image.
    static func menuSized(_ image: PlatformImage) -> PlatformImage {
        #if os(macOS)
        let copy = image.copy() as! NSImage
        copy.size = NSSize(width: 16, height: 16)
        return copy
        #else
        return roundedSquare(image, side: 16, radius: 4)
        #endif
    }
}

#if !os(macOS)
extension View {
    /// macOS forces slim overlay scroll bars; iOS already has them.
    func overlayScrollers() -> some View { self }
}
#endif

extension View {
    /// A fixed-width popover on macOS; a resizable sheet on iOS (where popovers become sheets).
    func popoverWidth(_ width: CGFloat) -> some View {
        #if os(macOS)
        frame(width: width)
        #else
        frame(maxWidth: .infinity, alignment: .topLeading)
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
        #endif
    }
}
