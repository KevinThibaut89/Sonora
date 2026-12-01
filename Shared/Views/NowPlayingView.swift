import SwiftUI

struct NowPlayingView: View {
    @Environment(SonosStore.self) private var store
    let group: RoomGroup
    /// The bottom player bar owns the controls; the expanded view only shows the music.
    var showControls = true

    @State private var showMembers = false

    var body: some View {
        GeometryReader { geo in
            let wide = geo.size.width > 700 && geo.size.height < 900
            let art = min(wide ? min(geo.size.height * 0.6, geo.size.width * 0.42) : min(geo.size.width * 0.62, geo.size.height * 0.42), 440)
            ZStack {
                Group {
                    if wide {
                        HStack(spacing: 44) {
                            artwork.frame(width: art, height: art)
                            controls.frame(maxWidth: 440)
                        }
                    } else {
                        VStack(spacing: 28) {
                            artwork.frame(width: art, height: art)
                            controls.frame(maxWidth: 460)
                        }
                    }
                }
                .padding(40)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .foregroundStyle(.white)
    }

    private var placeholderSymbol: String {
        switch group.source {
        case .tv: "tv"
        case .lineIn: "cable.connector"
        case .radio: "antenna.radiowaves.left.and.right"
        default: "music.note"
        }
    }

    private var artwork: some View {
        ArtworkView(url: group.track?.artURL, placeholderSymbol: placeholderSymbol, cornerRadius: 22)
            .shadow(color: .black.opacity(0.35), radius: 30, y: 16)
            .scaleEffect(group.playback == .playing ? 1 : 0.92)
            .animation(.spring(duration: 0.5, bounce: 0.25), value: group.playback == .playing)
            .id(group.coordinatorId)
    }

    private var controls: some View {
        VStack(alignment: .leading, spacing: 22) {
            VStack(alignment: .leading, spacing: 6) {
                Text(group.track?.title ?? "Nothing Playing")
                    .font(.system(size: 30, weight: .bold))
                    .lineLimit(2)
                    .contentTransition(.opacity)
                if let artist = group.track?.artist {
                    Text(artist).font(.title3).foregroundStyle(.white.opacity(0.78)).lineLimit(1)
                }
                if let album = group.track?.album ?? group.track?.station,
                   album != group.track?.title, album != group.track?.artist {
                    Text(album).font(.callout).foregroundStyle(.white.opacity(0.55)).lineLimit(1)
                }
            }
            .animation(.smooth, value: group.track?.title)
            .frame(maxWidth: .infinity, alignment: .leading)

            if showControls {
            Scrubber(group: group, tint: .white)

            HStack {
                Spacer()
                TransportBar(group: group)
                Spacer()
            }
            }

            if showControls { HStack(spacing: 12) {
                GroupVolumeControl(group: group, tint: .white)
                if group.memberIds.count > 1 {
                    Button { showMembers.toggle() } label: {
                        Image(systemName: "dial.medium").frame(width: 30, height: 30)
                    }
                    .buttonStyle(.plain)
                    .glassEffect(.regular.interactive(), in: .circle)
                    .help("Room volumes")
                    .popover(isPresented: $showMembers, arrowEdge: .top) {
                        MemberVolumes(group: group).padding(18).frame(width: 300)
                    }
                }
            } }

            if let next = group.nextTrack, group.source == .queue, !next.title.isEmpty {
                HStack(spacing: 10) {
                    ArtworkView(url: next.artURL, cornerRadius: 5).frame(width: 28, height: 28)
                    VStack(alignment: .leading, spacing: 0) {
                        Text("Up Next").font(.caption2.weight(.semibold)).foregroundStyle(.white.opacity(0.5))
                        Text([next.title, next.artist].compactMap { $0 }.joined(separator: " · "))
                            .font(.caption).lineLimit(1).foregroundStyle(.white.opacity(0.8))
                    }
                }
                .padding(8)
                .glassEffect(.regular, in: .rect(cornerRadius: 12))
            }
        }
    }
}

/// Window-wide animated gradient tinted from the current artwork.
struct NowPlayingBackdrop: View {
    let group: RoomGroup?
    /// Drifting costs GPU time under every glass surface, so only the expanded view animates.
    var allowAnimation = false
    @State private var palette: [RGB] = Palette.fallback

    var body: some View {
        MeshBackdrop(colors: palette, animated: allowAnimation && group?.playback == .playing)
            .task(id: group?.track?.artUrl) {
                guard let url = group?.track?.artURL else { palette = Palette.fallback; return }
                if let p = await ArtworkLoader.shared.palette(for: url) { palette = p }
            }
    }
}
