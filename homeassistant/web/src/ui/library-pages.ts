import { css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { MusicService } from '../model';
import { PAGE_TITLES, type CollectionPage } from '../store';
import type { MenuAction, PopoverRequest } from './base';
import { I, icon } from './icons';
import { MediaBrowser, mediaCss } from './media';
import { shared } from './styles';
import './artwork';
import './editing';
import './library';

export const PAGE_ICONS: Record<CollectionPage | 'home', string> = {
  home: I.home,
  playlists: I.playlist,
  artists: I.artist,
  albums: I.album,
  songs: I.note,
};

/**
 * A library page (like the Mac app's sidebar pages). Playlists: Sonos playlists, then your own
 * playlists on each linked service. Artists / Albums / Songs: each linked service's collection.
 * Opening an item browses into it, with Back.
 */
@customElement('so-library-page')
export class LibraryPageView extends MediaBrowser {
  @property() page: CollectionPage = 'playlists';
  /** Content width, for phone-sized tile columns. */
  @property({ type: Number }) width = 1000;
  @state() private refreshing = false;
  private revision = 0;

  static styles = [
    shared,
    mediaCss,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 32px;
      }
      .phead {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 36px;
      }
      .phead h1 {
        margin: 0;
        font-size: 28px;
        font-weight: 700;
        letter-spacing: -0.02em;
        flex: 1;
        min-width: 0;
      }
      .phead .round {
        width: 32px;
        height: 32px;
      }
      section {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .shead {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        min-height: 30px;
      }
      .shead .title2 {
        flex: 1;
        min-width: 0;
      }
      .tracks.list {
        grid-template-columns: minmax(0, 1fr);
      }
      /* Long lists: skip laying out and painting what is off screen. */
      .tracks.list .trow {
        content-visibility: auto;
        contain-intrinsic-size: auto 52px;
      }
      .mgrid .mtile {
        content-visibility: auto;
        contain-intrinsic-size: auto 210px;
      }
      .sgrid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(var(--min, 150px), 1fr));
        gap: 22px 18px;
      }
      .add {
        display: flex;
        flex-direction: column;
        gap: 6px;
        text-align: left;
        min-width: 0;
      }
      .add .ph {
        aspect-ratio: 1;
        border-radius: 12px;
        border: 1.5px dashed rgba(255, 255, 255, 0.3);
        display: grid;
        place-items: center;
        color: var(--so-secondary);
        transition:
          background 0.15s,
          color 0.15s;
      }
      .add:hover .ph {
        background: var(--so-fill);
        color: var(--so-text);
      }
      .add .t {
        font-size: 14px;
        font-weight: 500;
      }
      .note {
        color: var(--so-secondary);
        font-size: 14px;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .loading {
        display: grid;
        place-items: center;
        min-height: 140px;
      }
      .empty {
        display: grid;
        place-items: center;
        text-align: center;
        gap: 8px;
        padding: 60px 20px;
        color: var(--so-secondary);
      }
      .empty .icon {
        opacity: 0.6;
      }
      .small-spinner {
        width: 16px;
        height: 16px;
        border-width: 2px;
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.revision = this.store.mediaRevision;
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('page')) this.stack = [];
    // A service playlist was renamed or deleted: leave a deleted one's page.
    if (this.store.mediaRevision !== this.revision) {
      this.revision = this.store.mediaRevision;
      this.stack = [];
    }
    // Start loading what isn't loaded yet (cached in the store, so revisits are instant).
    for (const s of this.store.libraryServices) {
      if (this.page === 'playlists') this.store.loadServicePlaylists(s.id);
      else this.store.loadCollectionItems(s.id, this.page);
    }
  }

  private async refresh() {
    const s = this.store;
    this.refreshing = true;
    try {
      if (this.page === 'playlists') {
        await Promise.allSettled([s.loadLibrary(), ...s.libraryServices.map((x) => s.servicePlaylists(x.id, true))]);
      } else {
        const page = this.page;
        await Promise.allSettled(s.libraryServices.map((x) => s.loadCollectionItems(x.id, page, true)));
      }
    } finally {
      this.refreshing = false;
    }
  }

  /** Phones get two tile columns at least: shrink the tile minimum to fit. */
  private min(min: number) {
    return this.width < 420 ? Math.min(min, Math.floor((this.width - 18) / 2) - 1) : min;
  }

  private header(loading: boolean, extra: unknown = nothing) {
    return html`<div class="phead">
      <h1 class="ellipsis">${PAGE_TITLES[this.page]}</h1>
      ${loading || this.refreshing ? html`<div class="spinner small-spinner" aria-label="Loading"></div>` : nothing}
      <button class="round" title="Refresh" aria-label="Refresh ${PAGE_TITLES[this.page]}" ?disabled=${this.refreshing} @click=${() => this.refresh()}>
        ${icon(I.refresh, 18)}
      </button>
      ${extra}
    </div>`;
  }

  // ------------------------------------------------------------------ playlists

  private newPlaylistRequest(service?: MusicService): PopoverRequest {
    const s = this.store;
    return service
      ? {
          kind: 'prompt',
          heading: `New ${service.name} Playlist`,
          placeholder: 'Playlist name',
          confirmLabel: 'Create',
          run: (name) => s.createServicePlaylist(service.id, name),
        }
      : { kind: 'prompt', heading: 'New Sonos Playlist', placeholder: 'Playlist name', confirmLabel: 'Create', run: (name) => s.createPlaylist(name) };
  }

  /** Where a new playlist can go: Sonos, and each service that has playlists of yours. */
  private newPlaylistTargets(): (MusicService | undefined)[] {
    const s = this.store;
    const c = this.src.caps;
    const targets: (MusicService | undefined)[] = c.editPlaylists ? [undefined] : [];
    if (c.servicePlaylists && this.src.createServicePlaylist) {
      for (const x of s.libraryServices) if (s.servicePlaylistItems(x.id)?.length) targets.push(x);
    }
    return targets;
  }

  private newPlaylist(e: Event) {
    const anchor = e.currentTarget as Element;
    const targets = this.newPlaylistTargets();
    if (targets.length === 1) {
      this.openPopover(this.newPlaylistRequest(targets[0]), anchor);
      return;
    }
    const actions: MenuAction[] = targets.map((t) => ({
      label: t ? `New ${t.name} Playlist…` : 'New Sonos Playlist…',
      icon: t ? I.playlist : I.speaker,
      run: () => this.openPopover(this.newPlaylistRequest(t), anchor),
    }));
    this.openPopover({ kind: 'actions', heading: 'New Playlist', actions }, anchor);
  }

  private playlistsPage() {
    const s = this.store;
    const c = this.src.caps;
    const services = s.libraryServices;
    const loading = services.some((x) => s.servicePlaylistItems(x.id) === undefined);
    // Services with none are hidden; ones still loading only show the header's spinner.
    const shown = services.filter((x) => !!s.servicePlaylistItems(x.id)?.length);
    const canCreate = this.newPlaylistTargets().length > 0;
    return html`${this.header(
        loading,
        canCreate ? html`<button class="capsule" @click=${(e: Event) => this.newPlaylist(e)}>${icon(I.plus, 16)} New Playlist</button>` : nothing,
      )}
      ${c.playlists
        ? html`<section>
            <div class="shead"><div class="title2">Sonos Playlists</div></div>
            ${s.playlists.length || c.editPlaylists
              ? html`<div class="sgrid" style="--min:${this.min(150)}px">
                  ${s.playlists.map((p) => html`<so-tile .store=${s} .item=${p} opens></so-tile>`)}
                  ${c.editPlaylists
                    ? html`<button
                        class="add"
                        @click=${(e: Event) =>
                          this.openPopover(this.newPlaylistRequest(), (e.currentTarget as Element).querySelector('.ph') ?? (e.currentTarget as Element))}
                      >
                        <div class="ph">${icon(I.plus, 30)}</div>
                        <div class="t">New Playlist</div>
                      </button>`
                    : nothing}
                </div>`
              : html`<div class="note">${s.libraryLoaded ? 'No Sonos playlists yet.' : 'Loading…'}</div>`}
          </section>`
        : nothing}
      ${shown.map((x) => {
        const lists = s.servicePlaylistItems(x.id) ?? [];
        return html`<section>
          <div class="shead"><div class="title2 ellipsis">${x.name} Playlists</div></div>
          <div class="mgrid" style="--min:${this.min(150)}px">${lists.map((m) => this.tile(m))}</div>
        </section>`;
      })}`;
  }

  // ------------------------------------------------------------------ artists / albums / songs

  private collectionSection(x: MusicService, showName: boolean) {
    const s = this.store;
    const page = this.page;
    const folder = s.collectionFolder(x.id, page);
    const items = s.collectionItems(x.id, page);
    const error = s.collectionError(x.id, page);
    const title = PAGE_TITLES[page].toLowerCase();
    let body;
    if (error) body = html`<div class="note">${icon(I.alert, 18)} ${error}</div>`;
    else if (!items) body = html`<div class="loading"><div class="spinner"></div></div>`;
    else if (!items.length) body = html`<div class="note">No ${title} in your ${x.name} library yet.</div>`;
    else if (page === 'songs') body = html`<div class="tracks list">${items.map((m) => this.trackRow(m))}</div>`;
    else body = this.grid(items, this.min(page === 'artists' ? 130 : 150));
    const playable = folder?.canPlay && !!items?.length;
    return html`<section>
      ${showName || playable
        ? html`<div class="shead">
            ${showName ? html`<div class="title2 ellipsis">${x.name}</div>` : html`<span style="flex:1"></span>`}
            ${playable
              ? html`<button class="capsule prominent" @click=${() => s.playMedia(folder!, 'playNow')}>${icon(I.play, 16)} Play All</button>
                  <button class="capsule" @click=${() => s.playMedia(folder!, 'addToEnd')}>${icon(I.addToQueue, 16)} Add to Queue</button>`
              : nothing}
          </div>`
        : nothing}
      ${body}
    </section>`;
  }

  private collectionPage() {
    const s = this.store;
    const page = this.page;
    const services = s.libraryServices;
    // Sections for services known to have this folder; the rest are still being asked (spinner
    // in the header) or don't have it (hidden), so nothing appears only to vanish again.
    const shown = services.filter((x) => s.collectionFolder(x.id, page));
    const pending = services.some((x) => s.collectionFolder(x.id, page) === undefined);
    const loading = pending || shown.some((x) => !s.collectionItems(x.id, page) && !s.collectionError(x.id, page));
    const title = PAGE_TITLES[page];
    let empty: unknown = nothing;
    if (!shown.length) {
      empty = !s.servicesLoaded || pending
        ? html`<div class="loading"><div class="spinner"></div></div>`
        : html`<div class="empty">
            ${icon(PAGE_ICONS[page], 40)}
            <div class="headline" style="color:var(--so-text)">No ${title}</div>
            <div>
              ${services.length
                ? `Your music services don't list your ${title.toLowerCase()}.`
                : `Connect a music service in Search to see your ${title.toLowerCase()} here.`}
            </div>
          </div>`;
    }
    return html`${this.header(loading && !!shown.length)} ${empty} ${shown.map((x) => this.collectionSection(x, shown.length > 1))}`;
  }

  render() {
    if (this.stack.length) return this.browseView();
    return this.page === 'playlists' ? this.playlistsPage() : this.collectionPage();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'so-library-page': LibraryPageView;
  }
}
