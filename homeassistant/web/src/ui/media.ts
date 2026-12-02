import { css, html, nothing } from 'lit';
import { state } from 'lit/decorators.js';
import { formatTime, type MediaItem } from '../model';
import { StoreElement } from './base';
import { I, icon, mediaKindIcon } from './icons';
import './artwork';
import './strip';

const opensDirectly = (m: MediaItem) => m.kind === 'track' || m.kind === 'station';

/** Look of music-service items: song rows, album / playlist tiles, round artist tiles, the browse header. */
export const mediaCss = css`
  .tracks {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 2px 18px;
  }
  .mgrid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--min, 150px), 1fr));
    gap: 22px 18px;
  }
  .mtile {
    display: flex;
    flex-direction: column;
    gap: 6px;
    text-align: left;
    min-width: 0;
    transition: transform 0.3s cubic-bezier(0.3, 1.5, 0.6, 1);
  }
  .mtile:hover {
    transform: scale(1.03);
  }
  .mtile .t {
    font-size: 14px;
    font-weight: 500;
  }
  .mtile .s {
    font-size: 12px;
    color: var(--so-secondary);
    margin-top: -4px;
  }
  .round-art so-artwork {
    border-radius: 50%;
    overflow: hidden;
  }
  .round-art .t {
    text-align: center;
  }
  .trow {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 8px;
    border-radius: 10px;
    text-align: left;
    width: 100%;
    cursor: default;
    -webkit-user-select: none;
    user-select: none;
  }
  .trow:hover {
    background: rgba(255, 255, 255, 0.06);
  }
  .trow.selected {
    background: rgba(255, 255, 255, 0.13);
  }
  .trow .art {
    position: relative;
    width: 40px;
    flex: none;
  }
  .trow so-artwork {
    width: 40px;
  }
  /* One-click play on the artwork (a click on the row only selects it with a mouse). */
  .hplay {
    position: absolute;
    inset: 0;
    border-radius: 6px;
    display: grid;
    place-items: center;
    background: rgba(0, 0, 0, 0.45);
    color: white;
    opacity: 0;
    transition: opacity 0.15s;
    cursor: pointer;
  }
  .trow:hover .hplay {
    opacity: 1;
  }
  @media (hover: none) {
    .hplay {
      display: none;
    }
  }
  .trow .meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .browse-head {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .browse-head so-artwork {
    width: 96px;
  }
  /* Phones: leave the title room. */
  @container (max-width: 480px) {
    .browse-head {
      gap: 10px;
    }
    .browse-head so-artwork {
      width: 56px;
    }
  }
  .spinner {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 2.5px solid rgba(255, 255, 255, 0.2);
    border-top-color: white;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(1turn);
    }
  }
  .center {
    display: grid;
    place-items: center;
    padding: 40px;
  }
`;

/**
 * Shows music-service items and browses into them (albums, artists, playlists) on a stack with
 * Back. Shared by search results and the library pages.
 */
export class MediaBrowser extends StoreElement {
  @state() protected stack: { item: MediaItem; children: MediaItem[] | null }[] = [];
  /** The song row selected with a mouse (a double click plays it). */
  @state() protected selected: string | null = null;
  private pointer = '';

  /** Plays a song or station; opens anything else that can be browsed. */
  protected async open(m: MediaItem) {
    if (!m.canBrowse || opensDirectly(m)) {
      this.store.playMedia(m, 'playNow');
      return;
    }
    this.stack = [...this.stack, { item: m, children: null }];
    try {
      const children = await this.src.browse(m.serviceId, m.id);
      this.stack = this.stack.map((e) => (e.item === m ? { ...e, children } : e));
    } catch (e) {
      this.store.report(e);
      this.stack = this.stack.filter((x) => x.item !== m);
    }
  }

  protected menu(e: Event, m: MediaItem) {
    e.preventDefault();
    e.stopPropagation();
    if (!m.canPlay) return;
    this.openPopover({ kind: 'media', item: m }, e.currentTarget as Element);
  }

  /**
   * Songs: with a mouse a click selects and a double click plays; a tap (touch, pen) or Enter
   * plays right away. Everything else opens on one click.
   */
  private songClick(m: MediaItem) {
    if (m.kind === 'track' && this.pointer === 'mouse') this.selected = `${m.serviceId}:${m.id}`;
    else this.open(m);
  }
  private songDoubleClick(m: MediaItem) {
    if (m.kind === 'track' && this.pointer === 'mouse') this.open(m);
  }

  protected tile(m: MediaItem) {
    const artist = m.kind === 'artist';
    return html`<button
      class="mtile ${artist ? 'round-art' : ''}"
      title=${m.title}
      @pointerdown=${(e: PointerEvent) => (this.pointer = e.pointerType)}
      @click=${() => this.songClick(m)}
      @dblclick=${() => this.songDoubleClick(m)}
      @contextmenu=${(e: Event) => this.menu(e, m)}
    >
      <so-artwork .url=${this.src.artUrl(m.artUrl)} .icon=${mediaKindIcon(m.kind)} .seed=${m.title} radius=${artist ? 999 : 12}></so-artwork>
      <div class="t ellipsis">${m.title}</div>
      ${m.subtitle && !artist ? html`<div class="s ellipsis">${m.subtitle}</div>` : nothing}
    </button>`;
  }

  protected trackRow(m: MediaItem) {
    const key = `${m.serviceId}:${m.id}`;
    return html`<div
      class="trow ${this.selected === key ? 'selected' : ''}"
      role="button"
      tabindex="0"
      aria-selected=${this.selected === key}
      title=${m.title}
      @pointerdown=${(e: PointerEvent) => (this.pointer = e.pointerType)}
      @click=${() => this.songClick(m)}
      @dblclick=${() => this.songDoubleClick(m)}
      @keydown=${(e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.open(m);
        }
      }}
      @contextmenu=${(e: Event) => this.menu(e, m)}
    >
      <div class="art">
        <so-artwork .url=${this.src.artUrl(m.artUrl)} .icon=${mediaKindIcon(m.kind)} radius="6"></so-artwork>
        <span
          class="hplay"
          title="Play ${m.title}"
          @click=${(e: Event) => {
            e.stopPropagation();
            this.open(m);
          }}
          @dblclick=${(e: Event) => e.stopPropagation()}
          >${icon(I.play, 20)}</span
        >
      </div>
      <div class="meta">
        <span class="ellipsis" style="font-size:14px">${m.title}</span>
        <span class="caption secondary ellipsis">${[m.subtitle, m.album].filter(Boolean).join(' · ')}</span>
      </div>
      ${m.durationSecs ? html`<span class="caption tertiary mono">${formatTime(m.durationSecs)}</span>` : nothing}
    </div>`;
  }

  /** Tiles in a horizontal strip (with a heading), then songs as rows. */
  protected items(list: MediaItem[], heading = '') {
    const tracks = list.filter((m) => m.kind === 'track');
    const rest = list.filter((m) => m.kind !== 'track');
    return html`${rest.length ? html`<so-strip .heading=${heading}>${rest.map((m) => this.tile(m))}</so-strip>` : nothing}
    ${tracks.length
      ? html`${!rest.length && heading ? html`<div class="headline">${heading}</div>` : nothing}
          <div class="tracks">${tracks.map((m) => this.trackRow(m))}</div>`
      : nothing}`;
  }

  /** Tiles in a wrapping grid (no strip), then songs as rows. */
  protected grid(list: MediaItem[], min = 150) {
    const tracks = list.filter((m) => m.kind === 'track');
    const rest = list.filter((m) => m.kind !== 'track');
    return html`${rest.length ? html`<div class="mgrid" style="--min:${min}px">${rest.map((m) => this.tile(m))}</div>` : nothing}
    ${tracks.length ? html`<div class="tracks">${tracks.map((m) => this.trackRow(m))}</div>` : nothing}`;
  }

  protected browseView() {
    const top = this.stack[this.stack.length - 1];
    const m = top.item;
    return html`<div class="browse-head">
        <button class="round" title="Back" @click=${() => (this.stack = this.stack.slice(0, -1))}>${icon(I.back, 18)}</button>
        <so-artwork
          .url=${this.src.artUrl(m.artUrl)}
          .icon=${mediaKindIcon(m.kind)}
          .seed=${m.title}
          radius=${m.kind === 'artist' ? 999 : 12}
          style=${m.kind === 'artist' ? 'border-radius:50%;overflow:hidden' : ''}
        ></so-artwork>
        <div style="min-width:0;flex:1">
          <div class="title2 ellipsis">${m.title}</div>
          ${m.subtitle ? html`<div class="secondary ellipsis">${m.subtitle}</div>` : nothing}
        </div>
        ${m.canPlay
          ? html`<button class="capsule prominent" @click=${() => this.store.playMedia(m, 'playNow')}>${icon(I.play, 16)} Play</button>
              <button class="round" title="More" @click=${(e: Event) => this.menu(e, m)}>${icon(I.more, 18)}</button>`
          : nothing}
      </div>
      ${top.children == null ? html`<div class="center"><div class="spinner"></div></div>` : this.items(top.children)}`;
  }
}
