import Observation
import SwiftUI

/// What sits behind the interface.
enum BackdropStyle: String, CaseIterable, Identifiable, Sendable {
    case artwork, blurredArtwork, midnight, aurora, ocean, sunset, forest, graphite, black

    var id: String { rawValue }

    var title: String {
        switch self {
        case .artwork: "Artwork"
        case .blurredArtwork: "Blurred Artwork"
        case .midnight: "Midnight"
        case .aurora: "Aurora"
        case .ocean: "Ocean"
        case .sunset: "Sunset"
        case .forest: "Forest"
        case .graphite: "Graphite"
        case .black: "Pure Black"
        }
    }

    /// 3×3 mesh colors for the fixed themes (top row first).
    var palette: [RGB]? {
        let p: [String]
        switch self {
        case .midnight: p = ["#1B1A4A", "#2A1F63", "#3A2470", "#141B45", "#25205A", "#3B2A6E", "#0B0F2A", "#14163A", "#21194A"]
        case .aurora: p = ["#0E3B43", "#16514F", "#2B3F6B", "#103A3A", "#1F6152", "#3B2D6B", "#081F26", "#0E2B33", "#1B1D44"]
        case .ocean: p = ["#0B3558", "#0F4C75", "#1B5E8C", "#0A2E4D", "#12507A", "#1E6FA0", "#061C33", "#0A2944", "#0F3A5E"]
        case .sunset: p = ["#5A1D4A", "#7A2648", "#8C3A3A", "#41184A", "#6A2252", "#8A4A3A", "#24102E", "#3A1438", "#4E1E36"]
        case .forest: p = ["#123A2A", "#1C4D33", "#2A5A3A", "#0F3226", "#1A4532", "#2F5E44", "#08201A", "#0E2A20", "#16362A"]
        case .graphite: p = ["#2C2D33", "#34353C", "#3C3D45", "#25262C", "#2E2F36", "#383940", "#18191D", "#1F2025", "#26272D"]
        default: return nil
        }
        return p.map { RGB(hex: $0) }
    }
}

enum GlassStyle: String, CaseIterable, Identifiable, Sendable {
    case frosted, clear
    var id: String { rawValue }
    var title: String { self == .frosted ? "Frosted" : "Clear" }
}

/// Look-and-feel preferences: accent, background, dimming and glass.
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

    var backdrop: BackdropStyle {
        didSet { UserDefaults.standard.set(backdrop.rawValue, forKey: "backdrop") }
    }

    /// How much the background is darkened behind content, 0…0.7.
    var dim: Double {
        didSet { UserDefaults.standard.set(dim, forKey: "backdropDim") }
    }

    var glassStyle: GlassStyle {
        didSet { UserDefaults.standard.set(glassStyle.rawValue, forKey: "glassStyle") }
    }

    private init() {
        let d = UserDefaults.standard
        accentHex = d.string(forKey: "accentHex")
        backdrop = d.string(forKey: "backdrop").flatMap(BackdropStyle.init(rawValue:)) ?? .artwork
        dim = d.object(forKey: "backdropDim") as? Double ?? 0.2
        glassStyle = d.string(forKey: "glassStyle").flatMap(GlassStyle.init(rawValue:)) ?? .frosted
    }

    var glass: Glass { glassStyle == .clear ? .clear : .regular }

    var accent: Color {
        guard let hex = accentHex, let c = Color(hex: hex) else { return Platform.systemAccent }
        return c
    }
}

/// Shorthand used by views; reading it inside `body` tracks changes automatically.
@MainActor
enum Theme {
    static var accent: Color { Appearance.shared.accent }
    /// Tint for system controls (switches, prominent buttons, sliders). A near-white accent
    /// would hide the white switch knob and button labels, so those fall back to blue.
    static var controlTint: Color {
        let c = accent.resolve(in: EnvironmentValues())
        let luminance = 0.2126 * Double(c.red) + 0.7152 * Double(c.green) + 0.0722 * Double(c.blue)
        return luminance > 0.8 ? Color(red: 0, green: 0.48, blue: 1) : accent
    }
    /// The glass material every surface uses (frosted or clear, per Settings).
    static var glass: Glass { Appearance.shared.glass }
    /// Background dimming chosen in Settings.
    static var dim: Double { Appearance.shared.dim }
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
