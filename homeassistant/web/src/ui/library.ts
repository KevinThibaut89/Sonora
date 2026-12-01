import { css, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { LibraryItem, QueueAction } from '../model';
import { StoreElement } from './base';
import { I, icon } from './icons';
import { shared } from './styles';
import './artwork';

export const isInput = (i: LibraryItem) => i.section === 'input' || (!i.section && i.subtitle === 'Line-In');
export const isRadio = (i: LibraryItem) => i.section === 'radio' || (!i.section && i.isStream && !isInput(i));

export function itemIcon(i: LibraryItem) {
  if (isInput(i)) return I.input;
  if (i.isStream) return I.radio;
  return i.kind === 'playlist' ? I.playlist : I.star;
}

/** A favorite or playlist: artwork, title, subtitle; click plays, ⋯ / right-click offers queue actions. */
@customElement('so-tile')
export class Tile extends StoreElement {
  @property({ attribute: false }) item!: LibraryItem;

  static styles = [
    shared,
    css`
      :host {
        display: block;
        min-width: 0;
      }
      .tile {
        display: flex;
        flex-direction: column;
        gap: 6px;
        width: 100%;
        text-align: left;
        transition: transform 0.3s cubic-bezier(0.3, 1.5, 0.6, 1);
      }
      .tile:hover {
        transform: scale(1.03);
      }
      .tile:active {
        transform: scale(0.98);
      }
      .art {
        position: relative;
        border-radius: 12px;
        box-shadow: 0 3px 8px rgba(0, 0, 0, 0.12);
        transition: box-shadow 0.3s;
      }
      .tile:hover .art {
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
      }
      .play,
      .more {
        position: absolute;
        bottom: 8px;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: rgba(30, 30, 38, 0.55);
        -webkit-backdrop-filter: blur(12px);
        backdrop-filter: blur(12px);
        border: 0.5px solid rgba(255, 255, 255, 0.18);
        opacity: 0;
        transform: scale(0.7);
        transition:
          opacity 0.2s,
          transform 0.25s cubic-bezier(0.3, 1.5, 0.6, 1);
      }
      .play {
        right: 8px;
      }
      .more {
        left: 8px;
      }
      .tile:hover .play,
      .tile:hover .more,
      .tile:focus-visible .play {
        opacity: 1;
        transform: scale(1);
      }
      @media (hover: none) {
        .more {
          opacity: 1;
          transform: scale(0.85);
        }
      }
      .t {
        font-size: 14px;
        font-weight: 500;
      }
      .s {
        font-size: 12px;
        color: var(--so-secondary);
        margin-top: -4px;
      }
    `,
  ];

  private menu(e: Event) {
    e.preventDefault();
    e.stopPropagation();
    this.openPopover({ kind: 'item', item: this.item }, (e.currentTarget as Element) ?? this);
  }

  render() {
    const i = this.item;
    return html`<button
      class="tile"
      title="Play ${i.title}"
      @click=${() => this.store.playItem(i)}
      @contextmenu=${(e: Event) => this.menu(e)}
    >
      <div class="art">
        <so-artwork .url=${this.src.artUrl(i.artUrl)} .icon=${itemIcon(i)} .seed=${i.title} radius="12"></so-artwork>
        ${!i.isStream && this.src.caps.queueActions
          ? html`<span class="more" role="button" aria-label="More for ${i.title}" title="Queue options" @click=${(e: Event) => this.menu(e)}>${icon(I.more, 18)}</span>`
          : nothing}
        <span class="play">${icon(I.play, 18)}</span>
      </div>
      <div class="t ellipsis">${i.title}</div>
      ${i.subtitle ? html`<div class="s ellipsis">${i.subtitle}</div>` : nothing}
    </button>`;
  }
}

/** Queue actions for a favorite or playlist. Radio and inputs can only start right away. */
@customElement('so-item-menu')
export class ItemMenu extends StoreElement {
  @property({ attribute: false }) item!: LibraryItem;
  static styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        padding: 6px;
        min-width: 210px;
      }
      .head {
        padding: 8px 10px 6px;
        font-size: 12px;
        color: var(--so-secondary);
      }
      button {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        border-radius: 8px;
        font-size: 14px;
        text-align: left;
      }
      button:hover {
        background: var(--so-accent);
        color: white;
      }
    `,
  ];
  private go(a: QueueAction) {
    this.store.playItem(this.item, a);
    this.closePopover();
  }
  render() {
    const i = this.item;
    if (i.isStream || !this.src.caps.queueActions) {
      return html`<div class="head ellipsis">${i.title}</div>
        <button @click=${() => this.go('playNow')}>${icon(I.play, 18)} Play</button>`;
    }
    return html`<div class="head ellipsis">${i.title}</div>
      <button @click=${() => this.go('playNow')}>${icon(I.play, 18)} Play Now</button>
      <button @click=${() => this.go('playNext')}>${icon(I.playNext, 18)} Play Next</button>
      <button @click=${() => this.go('addToEnd')}>${icon(I.addToQueue, 18)} Add to Queue</button>
      <div class="divider"></div>
      <button @click=${() => this.go('replaceQueue')}>${icon(I.replace, 18)} Replace Queue</button>`;
  }
}

/** Home: favorites grouped by what they are, then Sonos playlists, then inputs. */
@customElement('so-home')
export class Home extends StoreElement {
  @property({ type: Number }) width = 1000;

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 32px;
      }
      section {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(var(--min), 1fr));
        gap: 22px 18px;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }
      .chips .capsule {
        height: 36px;
        padding: 0 14px;
        font-size: 14px;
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
        width: 40px;
        height: 40px;
        opacity: 0.6;
      }
    `,
  ];

  private grid(title: string, items: LibraryItem[], min: number) {
    if (!items.length) return nothing;
    // Phones get two columns at least: shrink the tile minimum to fit.
    const m = this.width < 420 ? Math.min(min, Math.floor((this.width - 18) / 2) - 1) : min;
    return html`<section>
      <div class="title2">${title}</div>
      <div class="grid" style="--min:${m}px">${items.map((i) => html`<so-tile .store=${this.store} .item=${i}></so-tile>`)}</div>
    </section>`;
  }

  render() {
    const s = this.store;
    const favs = s.visibleFavorites;
    const music = favs.filter((i) => !isInput(i) && !isRadio(i));
    const radio = favs.filter(isRadio);
    // The same input is often saved as a favorite more than once; show it once.
    const inputs = favs.filter(isInput).filter((i, n, all) => all.findIndex((x) => x.title === i.title) === n);
    if (!favs.length && !s.playlists.length) {
      return html`<div class="empty">
        ${icon(I.star, 40)}
        <div class="headline" style="color:var(--so-text)">${s.libraryLoaded ? 'No Favorites Yet' : 'Loading…'}</div>
        ${s.libraryLoaded ? html`<div>Add favorites in the Sonos app; they appear here.</div>` : nothing}
      </div>`;
    }
    return html`
      ${this.grid('Playlists & Albums', music, 150)} ${this.grid('Radio', radio, 130)} ${this.grid('Sonos Playlists', s.playlists, 130)}
      ${inputs.length
        ? html`<section>
            <div class="title2">Inputs</div>
            <div class="chips">
              ${inputs.map(
                (i) =>
                  html`<button class="capsule" title="Play ${i.title}" @click=${() => s.playItem(i)}>
                    ${icon(I.input, 17)} ${i.title.replace('Audio Component: ', '')}
                  </button>`,
              )}
            </div>
          </section>`
        : nothing}
    `;
  }
}
