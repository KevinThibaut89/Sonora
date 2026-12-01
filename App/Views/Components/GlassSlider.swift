import AppKit
import SwiftUI

/// A capsule slider in the macOS 26 style: thin at rest, swelling while dragged,
/// with trackpad haptics at the ends. `value` is 0…1.
struct GlassSlider: View {
    @Binding var value: Double
    var tint: Color = .primary
    var onEditingChanged: (Bool) -> Void = { _ in }
    /// When set, a click without dragging calls this instead of jumping the value.
    var onTap: (() -> Void)? = nil

    @State private var dragging = false
    @State private var hovering = false
    @State private var moved = false

    var body: some View {
        GeometryReader { geo in
            let w = max(geo.size.width, 1)
            let h: CGFloat = dragging ? 12 : (hovering ? 9 : 7)
            ZStack(alignment: .leading) {
                Capsule().fill(tint.opacity(0.16))
                Capsule()
                    .fill(tint.opacity(dragging ? 1 : 0.82))
                    .frame(width: max(h, w * value.clamped(0, 1)))
            }
            .frame(height: h)
            .frame(maxHeight: .infinity)
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { g in
                        if onTap != nil && !moved {
                            guard abs(g.translation.width) > 3 else { return }
                            moved = true
                        }
                        if !dragging {
                            dragging = true
                            onEditingChanged(true)
                        }
                        let new = (g.location.x / w).clamped(0, 1)
                        if (new == 0 || new == 1), new != value {
                            NSHapticFeedbackManager.defaultPerformer.perform(.alignment, performanceTime: .now)
                        }
                        value = new
                    }
                    .onEnded { _ in
                        if let onTap, !moved {
                            onTap()
                            return
                        }
                        moved = false
                        dragging = false
                        onEditingChanged(false)
                    }
            )
            .onHover { hovering = $0 }
            .animation(.spring(duration: 0.25, bounce: 0.3), value: dragging)
            .animation(.easeOut(duration: 0.15), value: hovering)
        }
        .frame(height: 22)
        .accessibilityElement()
        .accessibilityValue("\(Int(value * 100)) percent")
        .accessibilityAdjustableAction { dir in
            switch dir {
            case .increment: value = (value + 0.05).clamped(0, 1)
            case .decrement: value = (value - 0.05).clamped(0, 1)
            @unknown default: break
            }
            onEditingChanged(false)
        }
    }
}

/// Volume slider bound to a speaker value; ignores incoming updates while dragging.
struct VolumeSlider: View {
    var volume: UInt16
    var muted: Bool = false
    var tint: Color = .primary
    var onTap: (() -> Void)? = nil
    var onChange: (Double) -> Void

    @State private var local: Double = 0
    @State private var editing = false

    var body: some View {
        GlassSlider(value: $local, tint: muted ? tint.opacity(0.45) : tint, onEditingChanged: { editing = $0 }, onTap: onTap)
            .onAppear { local = Double(volume) / 100 }
            .onChange(of: volume) { _, v in if !editing { local = Double(v) / 100 } }
            .onChange(of: local) { _, v in if editing { onChange(v * 100) } }
    }
}
