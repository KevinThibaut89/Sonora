import SwiftUI

/// Full-screen player: artwork, title, progress, centered transport, volume, and the
/// room / queue / timer actions along the bottom.
struct NowPlayingScreen: View {
    @Environment(SonosStore.self) private var store
    @AppStorage("animatedBackdrop") private var animatedBackdrop = false
    @State private var showRooms = false
    @State private var showQueue = false
    @State private var showClock = false

    /// The group whose page is showing; kept in step with the store's selection.
    @State private var page: String?

    var body: some View {
        if let g = store.selectedGroup {
            GeometryReader { geo in
                let wide = geo.size.width > geo.size.height && geo.size.width > 700
                let art = min(wide ? geo.size.height * 0.62 : geo.size.width - 64, 460)
                ZStack(alignment: .top) {
                    NowPlayingBackdrop(group: g, allowAnimation: animatedBackdrop)
                        .overlay(Color.black.opacity(Theme.dim * 0.3))
                        .ignoresSafeArea()
                    // One page per group: swipe sideways to switch between rooms that aren't grouped.
                    ScrollView(.horizontal) {
                        LazyHStack(spacing: 0) {
                            ForEach(store.groups, id: \.coordinatorId) { group in
                                content(group, wide: wide, art: art)
                                    .containerRelativeFrame(.horizontal)
                            }
                        }
                        .scrollTargetLayout()
                    }
                    .scrollTargetBehavior(.paging)
                    .scrollIndicators(.hidden)
                    .scrollPosition(id: $page)
                    .scrollDisabled(store.groups.count < 2)
                    if store.groups.count > 1 {
                        PageDots(ids: store.groups.map(\.coordinatorId), current: g.coordinatorId)
                            .padding(.top, 14)
                    }
                }
            }
            .foregroundStyle(.white)
            .onAppear { page = g.coordinatorId }
            .onChange(of: page) { _, id in
                if let id, id != store.selectedGroup?.coordinatorId,
                   let next = store.groups.first(where: { $0.coordinatorId == id }) {
                    store.select(next)
                }
            }
            .onChange(of: store.selectedGroup?.coordinatorId) { _, id in
                if page != id { withAnimation { page = id } }
            }
            .sheet(isPresented: $showRooms) { RoomList(onPick: { showRooms = false }) }
            .sheet(isPresented: $showQueue) { QueueCard() }
            .sheet(isPresented: $showClock) { TimerAlarmsPopover(group: g) }
        } else {
            ProgressView()
        }
    }

    @ViewBuilder
    private func content(_ g: RoomGroup, wide: Bool, art: CGFloat) -> some View {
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
        .frame(maxHeight: .infinity)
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
                Spacer()
                action("Up Next", "list.bullet") { showQueue = true }
                Spacer()
                action(g.sleepTimerRemainingSecs.map { Format.time(Double($0)) } ?? "Timer",
                       g.sleepTimerRemainingSecs == nil ? "timer" : "moon.zzz.fill") { showClock = true }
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

/// Which group's page is showing, when there's more than one.
private struct PageDots: View {
    let ids: [String]
    let current: String

    var body: some View {
        HStack(spacing: 7) {
            ForEach(ids, id: \.self) { id in
                Circle()
                    .fill(.white.opacity(id == current ? 0.9 : 0.35))
                    .frame(width: 6, height: 6)
            }
        }
        .animation(.easeOut(duration: 0.2), value: current)
        .accessibilityHidden(true)
    }
}
