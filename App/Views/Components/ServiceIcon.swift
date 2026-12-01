import AppKit
import SwiftUI

/// A music service's logo, fetched from the service's own website (never a third party),
/// with a monogram fallback.
enum ServiceIcon {
    private static let domains: [String: String] = [
        "spotify": "www.spotify.com", "tidal": "tidal.com", "plex": "www.plex.tv", "tunein": "tunein.com",
        "apple music": "www.apple.com", "deezer": "www.deezer.com", "youtube music": "music.youtube.com",
        "sonos radio": "www.sonos.com", "qobuz": "www.qobuz.com", "soundcloud": "soundcloud.com",
        "amazon music": "www.amazon.com", "napster": "www.napster.com", "pandora": "www.pandora.com",
        "audible": "www.audible.com", "mixcloud": "www.mixcloud.com", "bandcamp": "bandcamp.com",
    ]

    static func load(name: String) async -> NSImage? {
        let key = name.lowercased()
        guard let domain = domains.first(where: { key.hasPrefix($0.key) })?.value else { return nil }
        for path in ["apple-touch-icon.png", "favicon.ico"] {
            guard let url = URL(string: "https://\(domain)/\(path)") else { continue }
            if let box = await ArtworkLoader.shared.image(for: url), box.image.size.width >= 16 {
                return rounded(box.image)
            }
        }
        return nil
    }

    /// 32×32 with rounded corners, so every logo sits in the same shape in menus and lists.
    private static func rounded(_ image: NSImage) -> NSImage {
        let side: CGFloat = 32
        let out = NSImage(size: NSSize(width: side, height: side))
        out.lockFocus()
        NSBezierPath(roundedRect: NSRect(x: 0, y: 0, width: side, height: side), xRadius: 7, yRadius: 7).addClip()
        image.draw(in: NSRect(x: 0, y: 0, width: side, height: side), from: .zero, operation: .sourceOver, fraction: 1)
        out.unlockFocus()
        return out
    }

    /// Menu-sized copy (menus draw images at their natural size).
    static func menuImage(_ image: NSImage) -> NSImage {
        let copy = image.copy() as! NSImage
        copy.size = NSSize(width: 16, height: 16)
        return copy
    }
}

/// Logo, or a colored monogram when a service has no usable icon.
struct ServiceBadge: View {
    @Environment(SonosStore.self) private var store
    let service: MusicService
    var size: CGFloat = 20

    var body: some View {
        if let img = store.serviceIcons[service.id] {
            Image(nsImage: img).resizable().interpolation(.high).frame(width: size, height: size)
        } else {
            let hue = Double(service.name.unicodeScalars.reduce(UInt32(5)) { ($0 &* 31) &+ $1.value } % 360) / 360
            RoundedRectangle(cornerRadius: size * 0.22, style: .continuous)
                .fill(Color(hue: hue, saturation: 0.6, brightness: 0.75))
                .overlay { Text(String(service.name.prefix(1))).font(.system(size: size * 0.55, weight: .bold)).foregroundStyle(.white) }
                .frame(width: size, height: size)
        }
    }
}
