import SwiftUI

/// Album art with a soft placeholder; cross-fades when the image changes.
struct ArtworkView: View {
    var url: URL?
    var placeholderSymbol: String = "music.note"
    var cornerRadius: CGFloat = 12
    /// When set, missing art becomes a colorful gradient derived from this text instead of grey.
    var placeholderSeed: String? = nil

    @State private var image: PlatformImage?

    var body: some View {
        ZStack {
            if let image {
                Image(platformImage: image)
                    .resizable()
                    .interpolation(.high)
                    .aspectRatio(contentMode: .fill)
                    .transition(.opacity)
            } else {
                GeometryReader { geo in
                    let side = min(geo.size.width, geo.size.height)
                    ZStack {
                        if let seed = placeholderSeed {
                            let hue = Double(seed.unicodeScalars.reduce(UInt32(7)) { ($0 &* 31) &+ $1.value } % 360) / 360
                            LinearGradient(colors: [Color(hue: hue, saturation: 0.55, brightness: 0.62),
                                                    Color(hue: (hue + 0.09).truncatingRemainder(dividingBy: 1), saturation: 0.7, brightness: 0.32)],
                                           startPoint: .topLeading, endPoint: .bottomTrailing)
                        } else {
                            LinearGradient(colors: [.white.opacity(0.16), .white.opacity(0.05)], startPoint: .topLeading, endPoint: .bottomTrailing)
                        }
                        Image(systemName: placeholderSymbol)
                            .resizable()
                            .scaledToFit()
                            .fontWeight(.medium)
                            .frame(width: side * 0.32, height: side * 0.32)
                            .foregroundStyle(placeholderSeed == nil ? AnyShapeStyle(.secondary) : AnyShapeStyle(.white.opacity(0.9)))
                    }
                }
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                .strokeBorder(.white.opacity(0.12), lineWidth: 0.5)
        }
        .animation(.easeInOut(duration: 0.35), value: image)
        .task(id: url) {
            guard let url else { image = nil; return }
            let box = await ArtworkLoader.shared.image(for: url)
            if !Task.isCancelled { image = box?.image }
        }
    }
}
