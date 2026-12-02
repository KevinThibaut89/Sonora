import SwiftUI

/// Full-screen player: artwork, title, progress, centered transport, volume, and the
/// room / queue / timer actions along the bottom.
struct NowPlayingScreen: View {
    @Environment(SonosStore.self) private var store
    @AppStorage("animatedBackdrop") private var animatedBackdrop = false
    @State private var showRooms = false
    @State private var showQueue = false
    @State private var showClock = false

    var body: some View {
        if let g = store.selectedGroup {
            GeometryReader { geo in
                let wide = geo.size.width > geo.size.height && geo.size.width > 700
                let art = min(wide ? geo.size.height * 0.62 : geo.size.width - 64, 460)
                ZStack {
                    NowPlayingBackdrop(group: g, allowAnimation: animatedBackdrop)
                        .overlay(Color.black.opacity(Theme.dim * 0.3))
                        .ignoresSafeArea()
                    Group {
                        if wide {
                            HStack(spacing: 40) {
                                artwork(g).frame(width: art, height: art)
                                controls(g).frame(maxWidth: 460)
                            }
                        } else {
                            VStack(spacing: 26) {
                                Spacer(minLength: 8)
                                artwork(g).frame(width: art, height: art)
                                controls(g)
                            }
                        }
                    }
                    .padding(.horizontal, 28)
                    .padding(.bottom, 20)
                }
            }
            .foregroundStyle(.white)
        } else {
            ProgressView()
        }
    }

    private func artwork(_ g: RoomGroup) -> some View {
        ArtworkView(url: g.track?.artURL, placeholderSymbol: g.source == .radio ? "antenna.radiowaves.left.and.right" : "music.note",
                    cornerRadius: 18, placeholderSeed: g.track?.station ?? g.track?.title)
            .shadow(color: .black.opacity(0.35), radius: 24, y: 12)
            .scaleEffect(g.playback == .playing ? 1 : 0.9)
            .animation(.spring(duration: 0.5, bounce: 0.25), value: g.playback == .playing)
    }

    private func controls(_ g: RoomGroup) -> some View {
        VStack(alignment: .leading, spacing: 22) {
            VStack(alignment: .leading, spacing: 4) {
                Text(g.track?.title ?? "Nothing Playing").font(.title2.bold()).lineLimit(2)
                if let a = g.track?.artist ?? g.track?.station, a != g.track?.title {
                    Text(a).font(.title3).foregroundStyle(.white.opacity(0.75)).lineLimit(1)
                }
                if let from = g.playingFrom {
                    PlayingFromLabel(from: from).font(.subheadline.weight(.medium)).foregroundStyle(.white.opacity(0.7))
                }
                Text(g.name).font(.subheadline).foregroundStyle(.white.opacity(0.5)).lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            Scrubber(group: g, tint: .white)

            HStack { Spacer(); TransportBar(group: g); Spacer() }

            GroupVolumeControl(group: g, tint: .white)

            HStack {
                action("Rooms", g.memberIds.count > 1 ? "hifispeaker.2.fill" : "hifispeaker.fill") { showRooms = true }
                    .sheet(isPresented: $showRooms) { RoomList(onPick: { showRooms = false }) }
                Spacer()
                action("Up Next", "list.bullet") { showQueue = true }
                    .sheet(isPresented: $showQueue) { QueueCard() }
                Spacer()
                action(g.sleepTimerRemainingSecs.map { Format.time(Double($0)) } ?? "Timer",
                       g.sleepTimerRemainingSecs == nil ? "timer" : "moon.zzz.fill") { showClock = true }
                    .sheet(isPresented: $showClock) { TimerAlarmsPopover(group: g) }
            }
            .padding(.horizontal, 8)
        }
    }

    private func action(_ title: String, _ symbol: String, _ run: @escaping () -> Void) -> some View {
        Button(action: run) {
            VStack(spacing: 6) {
                Image(systemName: symbol)
                    .font(.title3)
                    .frame(width: 48, height: 48)
                    .glassEffect(Theme.glass.interactive(), in: .circle)
                Text(title).font(.caption).foregroundStyle(.white.opacity(0.7))
            }
        }
        .buttonStyle(.plain)
    }
}
