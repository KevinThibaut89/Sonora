import Observation
import SwiftUI

/// The user's accent color. `nil` follows the macOS system accent.
@MainActor
@Observable
final class Appearance {
    static let shared = Appearance()

    struct Preset: Identifiable, Hashable {
        let name: String
        let hex: String?
        var id: String { hex ?? "system" }
    }

    static let presets: [Preset] = [
        Preset(name: "System", hex: nil),
        Preset(name: "Blue", hex: "#0A84FF"),
        Preset(name: "Indigo", hex: "#5E5CE6"),
        Preset(name: "Purple", hex: "#BF5AF2"),
        Preset(name: "Pink", hex: "#FF375F"),
        Preset(name: "Red", hex: "#FF453A"),
        Preset(name: "Mint", hex: "#63E6BE"),
        Preset(name: "Green", hex: "#30D158"),
        Preset(name: "Teal", hex: "#40C8E0"),
        Preset(name: "Graphite", hex: "#8E8E93"),
    ]

    var accentHex: String? {
        didSet { UserDefaults.standard.set(accentHex, forKey: "accentHex") }
    }

    private init() {
        accentHex = UserDefaults.standard.string(forKey: "accentHex")
    }

    var accent: Color {
        guard let hex = accentHex, let c = Color(hex: hex) else { return Platform.systemAccent }
        return c
    }
}

/// Shorthand used by views; reading it inside `body` tracks changes automatically.
@MainActor
enum Theme {
    static var accent: Color { Appearance.shared.accent }
}

extension Color {
    init?(hex: String) {
        var s = hex.trimmingCharacters(in: .whitespaces)
        if s.hasPrefix("#") { s.removeFirst() }
        guard s.count == 6, let v = UInt32(s, radix: 16) else { return nil }
        self.init(.sRGB, red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
    }

    var hexString: String? {
        #if os(macOS)
        guard let c = NSColor(self).usingColorSpace(.sRGB) else { return nil }
        #else
        let c = UIColor(self)
        #endif
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        c.getRed(&r, green: &g, blue: &b, alpha: &a)
        return String(format: "#%02X%02X%02X", Int((r * 255).rounded()), Int((g * 255).rounded()), Int((b * 255).rounded()))
    }
}
