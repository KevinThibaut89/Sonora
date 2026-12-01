import SwiftUI

/// An animated mesh gradient tinted from the album art. It drifts only while music plays,
/// so it costs nothing when idle.
struct MeshBackdrop: View {
    var colors: [RGB]
    var animated: Bool

    var body: some View {
        let cs = (colors.count == 9 ? colors : Palette.fallback).map(\.color)
        Group {
            if animated {
                TimelineView(.animation(minimumInterval: 1.0 / 15)) { ctx in
                    mesh(cs, t: ctx.date.timeIntervalSinceReferenceDate)
                }
            } else {
                mesh(cs, t: 0)
            }
        }
        .overlay(LinearGradient(colors: [.black.opacity(0.05), .black.opacity(0.45)], startPoint: .top, endPoint: .bottom))
        .animation(.easeInOut(duration: 1.2), value: colors)
    }

    private func mesh(_ cs: [Color], t: Double) -> some View {
        let a = sin(t * 0.21) * 0.12, b = cos(t * 0.17) * 0.12, c = sin(t * 0.13 + 1) * 0.08
        let points: [SIMD2<Float>] = [
            [0, 0], [Float(0.5 + c), 0], [1, 0],
            [0, Float(0.5 + b)], [Float(0.5 + a), Float(0.5 + b)], [1, Float(0.5 - a)],
            [0, 1], [Float(0.5 - c), 1], [1, 1],
        ]
        return MeshGradient(width: 3, height: 3, points: points, colors: cs, smoothsColors: true)
    }
}
