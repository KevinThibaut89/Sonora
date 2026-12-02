import SwiftUI

struct ImageBox: @unchecked Sendable {
    let image: PlatformImage
}

struct RGB: Sendable, Hashable {
    var r: Double, g: Double, b: Double
    var color: Color { Color(red: r, green: g, blue: b) }

    init(r: Double, g: Double, b: Double) {
        self.r = r
        self.g = g
        self.b = b
    }

    init(hex: String) {
        let v = UInt32(hex.trimmingCharacters(in: CharacterSet(charactersIn: "#")), radix: 16) ?? 0
        self.init(r: Double((v >> 16) & 0xFF) / 255, g: Double((v >> 8) & 0xFF) / 255, b: Double(v & 0xFF) / 255)
    }
}

/// Loads album art (often served by the speakers themselves) with in-memory and URL caching,
/// and derives a 3×3 color palette for the mesh gradient backdrop.
actor ArtworkLoader {
    static let shared = ArtworkLoader()

    private var images: [URL: ImageBox] = [:]
    private var order: [URL] = []
    private var palettes: [URL: [RGB]] = [:]
    private var inflight: [URL: Task<ImageBox?, Never>] = [:]
    private let session: URLSession = {
        let c = URLSessionConfiguration.default
        c.urlCache = URLCache(memoryCapacity: 24 << 20, diskCapacity: 200 << 20)
        c.requestCachePolicy = .returnCacheDataElseLoad
        c.timeoutIntervalForRequest = 8
        return URLSession(configuration: c)
    }()

    func image(for url: URL) async -> ImageBox? {
        if let i = images[url] { return i }
        if let t = inflight[url] { return await t.value }
        let session = self.session
        let task = Task<ImageBox?, Never> {
            guard let (data, resp) = try? await session.data(from: url),
                  ((resp as? HTTPURLResponse)?.statusCode ?? 200) < 400,
                  let image = PlatformImage(data: data) else { return nil }
            return ImageBox(image: image)
        }
        inflight[url] = task
        let result = await task.value
        inflight[url] = nil
        if let result {
            images[url] = result
            order.append(url)
            if order.count > 250 { images[order.removeFirst()] = nil }
        }
        return result
    }

    func palette(for url: URL) async -> [RGB]? {
        if let p = palettes[url] { return p }
        guard let box = await image(for: url) else { return nil }
        let p = Palette.extract(box.image)
        if !p.isEmpty { palettes[url] = p }
        return p.isEmpty ? nil : p
    }
}

enum Palette {
    static let fallback: [RGB] = [
        RGB(r: 0.20, g: 0.13, b: 0.30), RGB(r: 0.32, g: 0.16, b: 0.28), RGB(r: 0.45, g: 0.20, b: 0.22),
        RGB(r: 0.14, g: 0.16, b: 0.34), RGB(r: 0.28, g: 0.18, b: 0.36), RGB(r: 0.52, g: 0.26, b: 0.20),
        RGB(r: 0.08, g: 0.10, b: 0.22), RGB(r: 0.16, g: 0.12, b: 0.26), RGB(r: 0.30, g: 0.16, b: 0.18),
    ]

    /// Averages the image into a 3×3 grid, then tunes each cell for a legible dark backdrop.
    static func extract(_ image: PlatformImage) -> [RGB] {
        guard let cg = image.cgImageRef else { return [] }
        let side = 24
        var px = [UInt8](repeating: 0, count: side * side * 4)
        let ok: Bool = px.withUnsafeMutableBytes { buf in
            guard let ctx = CGContext(data: buf.baseAddress, width: side, height: side, bitsPerComponent: 8,
                                      bytesPerRow: side * 4, space: CGColorSpaceCreateDeviceRGB(),
                                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
            ctx.interpolationQuality = .high
            ctx.draw(cg, in: CGRect(x: 0, y: 0, width: side, height: side))
            return true
        }
        guard ok else { return [] }
        let cell = side / 3
        var out: [RGB] = []
        for gy in 0..<3 {
            for gx in 0..<3 {
                var r = 0.0, g = 0.0, b = 0.0
                for y in gy * cell..<(gy + 1) * cell {
                    for x in gx * cell..<(gx + 1) * cell {
                        let i = (y * side + x) * 4
                        r += Double(px[i]); g += Double(px[i + 1]); b += Double(px[i + 2])
                    }
                }
                let n = Double(cell * cell) * 255
                out.append(tune(RGB(r: r / n, g: g / n, b: b / n)))
            }
        }
        // Black-and-white art makes a lifeless grey wash; blend it with a tinted default.
        let sat = out.map { c -> Double in let mx = max(c.r, c.g, c.b), mn = min(c.r, c.g, c.b); return mx == 0 ? 0 : (mx - mn) / mx }
        if sat.reduce(0, +) / Double(max(sat.count, 1)) < 0.18 {
            out = zip(out, fallback).map { a, b in RGB(r: a.r * 0.45 + b.r * 0.55, g: a.g * 0.45 + b.g * 0.55, b: a.b * 0.45 + b.b * 0.55) }
        }
        return out
    }

    private static func tune(_ c: RGB) -> RGB {
        let ns = PlatformColor(red: c.r, green: c.g, blue: c.b, alpha: 1)
        var h: CGFloat = 0, s: CGFloat = 0, v: CGFloat = 0, a: CGFloat = 0
        ns.getHue(&h, saturation: &s, brightness: &v, alpha: &a)
        let tuned = PlatformColor(hue: h, saturation: min(1, s * 1.25 + 0.05), brightness: min(0.62, max(0.16, v * 0.85)), alpha: 1)
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, al: CGFloat = 0
        tuned.getRed(&r, green: &g, blue: &b, alpha: &al)
        return RGB(r: r, g: g, b: b)
    }
}
