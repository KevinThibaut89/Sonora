import { css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import type { LibraryItem, QueueAction } from '../model';
import { SECTION_TITLES, type SectionKey } from '../store';
import { StoreElement } from './base';
import { menuCss } from './editing';
import { I, icon } from './icons';
import { shared } from './styles';
import './artwork';
import './editing';

export const isInput = (i: LibraryItem) => i.section === 'input' || (!i.section && i.subtitle === 'Line-In');
export const isRadio = (i: LibraryItem) => i.section === 'radio' || (!i.section && i.isStream && !isInput(i));
const isPlaylist = (i: LibraryItem) => i.kind === 'playlist';

export function itemIcon(i: LibraryItem) {
  if (isInput(i)) return I.input;
  if (i.isStream) return I.radio;
  return i.kind === 'playlist' ? I.playlist : I.star;
}

/** Asks the app to focus the search field (favorites are added from search results). */
export function focusSearch(from: Element) {
  from.dispatchEvent(new CustomEvent('so-focus-search', { bubbles: true, composed: true }));
}

/** The (−) badge's confirmation for a favorite or Sonos playlist. */
function removeRequest(store: StoreElement['store'], items: LibraryItem[]) {
  const i = items[0];
  return isPlaylist(i)
    ? {
        kind: 'confirm' as const,
        heading: `Delete “${i.title}”?`,
        message: 'The playlist is removed from your Sonos system.',
        confirmLabel: 'Delete Playlist',
        run: () => store.deletePlaylist(i),
      }
    : {
        kind: 'confirm' as const,
        heading: `Remove “${i.title.replace('Audio Component: ', '')}”?`,
        message: 'It is removed from Sonos Favorites in every Sonos app.',
        confirmLabel: 'Remove',
        run: () => store.removeFavorites(items),
      };
}

/**
 * A favorite or playlist: artwork, title, subtitle; click plays, ⋯ / right-click opens its menu.
 * While the Home screen is being edited it doesn't play: it shows a (−) badge and can be dragged.
 */
@customElement('so-tile')
export class Tile extends StoreElement {
  @property({ attribute: false }) item!: LibraryItem;
  @property({ type: Boolean, reflect: true }) editing = false;
  /** A click opens the Sonos playlist's track list instead of playing; the ▶ button plays (Playlists page). */
  @property({ type: Boolean, reflect: true }) opens = false;
  private lastPointer = 'mouse';

  static styles = [
    shared,
    css`
      :host {
        display: block;
        min-width: 0;
        /* Press and hold edits Home: no callout, selection or image drag. */
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
        -webkit-user-drag: none;
      }
      :host([editing]) {
        cursor: grab;
      }
      .tile {
        display: flex;
        flex-direction: column;
        gap: 6px;
        width: 100%;
        text-align: left;
        transition: transform 0.3s cubic-bezier(0.3, 1.5, 0.6, 1);
      }
      :host(:not([editing])) .tile:hover {
        transform: scale(1.03);
      }
      :host(:not([editing])) .tile:active {
        transform: scale(0.98);
      }
      :host([editing]) .tile {
        cursor: grab;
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
        .more,
        :host([opens]) .play {
          opacity: 1;
          transform: scale(0.85);
        }
      }
      :host([opens]) .play:hover {
        background: var(--so-accent);
      }
      .badge {
        position: absolute;
        top: -7px;
        left: -7px;
        z-index: 1;
        width: 26px;
        height: 26px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: rgba(70, 70, 80, 0.92);
        -webkit-backdrop-filter: blur(12px);
        backdrop-filter: blur(12px);
        border: 0.5px solid rgba(255, 255, 255, 0.25);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
        cursor: pointer;
        animation: badge 0.25s cubic-bezier(0.3, 1.5, 0.6, 1);
      }
      .badge:hover {
        background: #ff453a;
      }
      @keyframes badge {
        from {
          transform: scale(0.3);
          opacity: 0;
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
    // A long touch is "edit Home", not "show the menu" (⋯ still opens it on touch screens).
    if (this.editing || (e.type === 'contextmenu' && this.lastPointer === 'touch')) return;
    this.openPopover({ kind: 'item', item: this.item }, (e.currentTarget as Element) ?? this);
  }

  /** Whether this tile's menu offers more than "Play". */
  private get hasMenu() {
    const i = this.item;
    const c = this.src.caps;
    return (!i.isStream && c.queueActions) || (isPlaylist(i) ? c.editPlaylists : c.editFavorites);
  }

  /** Favorites can be removed, Sonos playlists deleted, when the source allows it. */
  get removable() {
    return isPlaylist(this.item) ? this.src.caps.editPlaylists : this.src.caps.editFavorites;
  }

  private activate() {
    if (this.editing) return;
    if (this.opens) this.openPopover({ kind: 'playlist', item: this.item }, this);
    else this.store.playItem(this.item);
  }

  render() {
    const i = this.item;
    const editing = this.editing;
    const opens = this.opens && !editing;
    const subtitle = i.subtitle || (opens && isPlaylist(i) ? 'Sonos Playlist' : '');
    return html`<button
      class="tile"
      title=${editing ? `Drag to reorder ${i.title}` : opens ? `Open ${i.title}` : `Play ${i.title}`}
      @pointerdown=${(e: PointerEvent) => (this.lastPointer = e.pointerType)}
      @click=${() => this.activate()}
      @contextmenu=${(e: Event) => this.menu(e)}
    >
      <div class="art">
        ${editing && this.removable
          ? html`<span
              class="badge"
              role="button"
              data-nodrag
              aria-label=${isPlaylist(i) ? `Delete ${i.title}` : `Remove ${i.title} from Favorites`}
              title=${isPlaylist(i) ? 'Delete Playlist' : 'Remove from Favorites'}
              @click=${(e: Event) => {
                e.stopPropagation();
                this.openPopover(removeRequest(this.store, [i]), e.currentTarget as Element);
              }}
              >${icon(I.minus, 16)}</span
            >`
          : nothing}
        <so-artwork .url=${this.src.artUrl(i.artUrl)} .icon=${itemIcon(i)} .seed=${i.title} radius="12"></so-artwork>
        ${!editing && this.hasMenu
          ? html`<span class="more" role="button" aria-label="More for ${i.title}" title="More" @click=${(e: Event) => this.menu(e)}>${icon(I.more, 18)}</span>`
          : nothing}
        ${editing
          ? nothing
          : opens
            ? html`<span
                class="play"
                role="button"
                aria-label="Play ${i.title}"
                title="Play"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this.store.playItem(i);
                }}
                >${icon(I.play, 18)}</span
              >`
            : html`<span class="play">${icon(I.play, 18)}</span>`}
      </div>
      <div class="t ellipsis">${i.title}</div>
      ${subtitle ? html`<div class="s ellipsis">${subtitle}</div>` : nothing}
    </button>`;
  }
}

/**
 * The menu of a favorite or Sonos playlist: queue actions, Add to Playlist, and (when the source
 * can) Remove from Favorites, or Open / Rename / Delete for a Sonos playlist.
 */
@customElement('so-item-menu')
export class ItemMenu extends StoreElement {
  @property({ attribute: false }) item!: LibraryItem;
  /** The element the menu was opened from (Open re-anchors the playlist sheet there). */
  @property({ attribute: false }) anchor?: Element;
  @state() private step: 'main' | 'add' | 'remove' | 'rename' | 'delete' = 'main';

  static styles = [shared, menuCss];

  private go(a: QueueAction) {
    this.store.playItem(this.item, a);
    this.closePopover();
  }

  render() {
    const i = this.item;
    const s = this.store;
    const c = this.src.caps;
    const playlist = isPlaylist(i);
    switch (this.step) {
      case 'add':
        return html`<so-add-to-playlist .store=${s} .what=${i} @back=${() => (this.step = 'main')}></so-add-to-playlist>`;
      case 'rename':
        return html`<so-prompt
          heading="Rename Playlist"
          .value=${i.title}
          confirmLabel="Rename"
          @submit=${(e: CustomEvent<string>) => {
            s.renamePlaylist(i, e.detail);
            this.closePopover();
          }}
          @cancel=${() => (this.step = 'main')}
        ></so-prompt>`;
      case 'remove':
      case 'delete': {
        const r = removeRequest(s, [i]);
        return html`<so-confirm
          heading=${r.heading}
          message=${r.message}
          confirmLabel=${r.confirmLabel}
          @confirm=${() => {
            r.run();
            this.closePopover();
          }}
          @cancel=${() => (this.step = 'main')}
        ></so-confirm>`;
      }
    }
    const queue = !i.isStream && c.queueActions;
    const canAdd = !i.isStream && c.editPlaylists;
    return html`<div class="head"><span class="ellipsis">${i.title}</span></div>
      ${playlist
        ? html`<button class="item" @click=${() => this.openPopover({ kind: 'playlist', item: i }, this.anchor?.isConnected ? this.anchor : this)}>
              ${icon(I.list, 18)} Open
            </button>
            <div class="divider"></div>`
        : nothing}
      ${queue
        ? html`<button class="item" @click=${() => this.go('playNow')}>${icon(I.play, 18)} Play Now</button>
            <button class="item" @click=${() => this.go('playNext')}>${icon(I.playNext, 18)} Play Next</button>
            <button class="item" @click=${() => this.go('addToEnd')}>${icon(I.addToQueue, 18)} Add to Queue</button>
            <div class="divider"></div>
            <button class="item" @click=${() => this.go('replaceQueue')}>${icon(I.replace, 18)} Replace Queue</button>`
        : html`<button class="item" @click=${() => this.go('playNow')}>${icon(I.play, 18)} Play</button>`}
      ${canAdd || (playlist ? c.editPlaylists : c.editFavorites) ? html`<div class="divider"></div>` : nothing}
      ${canAdd ? html`<button class="item" @click=${() => (this.step = 'add')}>${icon(I.addToQueue, 18)} Add to Playlist…</button>` : nothing}
      ${playlist && c.editPlaylists
        ? html`<button class="item" @click=${() => (this.step = 'rename')}>${icon(I.pencil, 18)} Rename…</button>
            <button class="item destructive" @click=${() => (this.step = 'delete')}>${icon(I.trash, 18)} Delete Playlist</button>`
        : nothing}
      ${!playlist && c.editFavorites
        ? html`<button class="item destructive" @click=${() => (this.step = 'remove')}>${icon(I.favoriteRemove, 18)} Remove from Favorites</button>`
        : nothing}`;
  }
}

interface Drag {
  key: SectionKey;
  id: string;
  el: HTMLElement;
  pointerId: number;
  x0: number;
  y0: number;
  /** Layout position (offsetLeft/Top) when the drag started. */
  ox: number;
  oy: number;
  x: number;
  y: number;
  active: boolean;
  /** Pending: a touch hold that lifts the tile, or (not editing) the hold that starts editing. */
  timer?: number;
  /** The pointer went down while not editing: holding it starts editing. */
  hold: boolean;
}

/** How long to press a tile to start editing Home, and how far the pointer may wander. */
const HOLD_MS = 500;
const HOLD_SLOP = 6;

/**
 * Home: favorites grouped by what they are, then Sonos playlists, then inputs. Edit reorders and
 * hides sections, reorders tiles (drag, or ← → on a focused tile), removes favorites and playlists
 * and adds new ones. The arrangement is stored per card / panel on this device.
 */
@customElement('so-home')
export class Home extends StoreElement {
  @property({ type: Number }) width = 1000;
  @state() private editing = false;
  /** The order of the section being dragged in, while dragging (`start`: before the drag). */
  @state() private dragOrder: { key: SectionKey; ids: string[]; start?: string[] } | null = null;
  private drag?: Drag;
  private flip?: Map<HTMLElement, DOMRect>;
  /** Swallow the click that ends a hold or a drag (it must not play the tile or end editing). */
  private swallowClick = false;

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
      .shead {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 30px;
      }
      .shead .title2 {
        flex: 1;
        min-width: 0;
      }
      .shead .round {
        width: 30px;
        height: 30px;
      }
      .done {
        margin-left: 6px;
        background: var(--so-accent);
        color: white;
        border-color: transparent;
        font-weight: 600;
      }
      .done:hover {
        background: color-mix(in srgb, var(--so-accent) 85%, white) !important;
      }
      .grid,
      .chips,
      [data-hold] {
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
      }
      section.off .title2,
      section.off .grid,
      section.off .chips {
        opacity: 0.35;
        filter: saturate(0.4);
      }
      .grid {
        position: relative;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(var(--min), 1fr));
        gap: 22px 18px;
      }
      .editing .grid,
      .editing .chips {
        touch-action: pan-y;
      }
      .lifted {
        position: relative;
        z-index: 5;
        transition: none !important;
        filter: drop-shadow(0 14px 24px rgba(0, 0, 0, 0.45));
        scale: 1.06;
        cursor: grabbing !important;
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
      .chips {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }
      .chips .capsule {
        height: 36px;
        padding: 0 14px;
        font-size: 14px;
      }
      .chip {
        position: relative;
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
      }
      .editing .chip .capsule {
        cursor: grab;
      }
      .chip .badge {
        position: absolute;
        top: -8px;
        left: -8px;
        z-index: 1;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: rgba(70, 70, 80, 0.92);
        border: 0.5px solid rgba(255, 255, 255, 0.25);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
      }
      .chip .badge:hover {
        background: #ff453a;
      }
      .hint {
        font-size: 13px;
        color: var(--so-secondary);
        margin-top: -20px;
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
      .allhidden {
        display: flex;
        align-items: center;
        gap: 10px;
        color: var(--so-secondary);
        font-size: 14px;
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    // Once a touch drag has started, keep the page from scrolling under the finger.
    this.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.addEventListener('click', this.onClickCapture, { capture: true });
    this.addEventListener('dragstart', this.onDragStart);
    this.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('keydown', this.onEscape);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('touchmove', this.onTouchMove);
    this.removeEventListener('click', this.onClickCapture, { capture: true });
    this.removeEventListener('dragstart', this.onDragStart);
    this.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('keydown', this.onEscape);
    this.endDrag(false);
  }

  private onTouchMove = (e: TouchEvent) => {
    if (this.drag?.active) e.preventDefault();
  };
  private onClickCapture = (e: Event) => {
    if (!this.swallowClick) return;
    this.swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  };
  /** Images and links inside tiles must not start a native drag. */
  private onDragStart = (e: Event) => e.preventDefault();
  /** A long touch shows no context menu while it is becoming a hold or a drag. */
  private onContextMenu = (e: Event) => {
    if (this.drag || this.editing) e.preventDefault();
  };
  /** Escape ends editing (unless it just closed a popover, which marks it handled). */
  private onEscape = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this.editing && !e.defaultPrevented) this.setEditing(false);
  };

  get isEditing() {
    return this.editing;
  }

  setEditing(on: boolean) {
    this.endDrag(false);
    this.editing = on;
  }

  // ------------------------------------------------------------------ sections

  /** Everything Home shows, by section, in the user's order. */
  private sections(): Record<SectionKey, LibraryItem[]> {
    const s = this.store;
    const favs = s.visibleFavorites;
    // The same input is often saved as a favorite more than once; show it once.
    const inputs = favs.filter(isInput).filter((i, n, all) => all.findIndex((x) => x.title === i.title) === n);
    const raw: Record<SectionKey, LibraryItem[]> = {
      music: favs.filter((i) => !isInput(i) && !isRadio(i)),
      radio: favs.filter(isRadio),
      playlists: s.playlists,
      inputs,
    };
    const out = {} as Record<SectionKey, LibraryItem[]>;
    for (const k of Object.keys(raw) as SectionKey[]) {
      const d = this.dragOrder?.key === k ? this.dragOrder : null;
      out[k] = d
        ? d.ids.map((id) => raw[k].find((i) => i.id === id)).filter((i): i is LibraryItem => !!i)
        : s.arrange(k, raw[k], (i) => i.id);
    }
    return out;
  }

  /** Whether an empty section is still worth showing while editing (it has an Add tile). */
  private canAddTo(key: SectionKey) {
    const c = this.src.caps;
    if (key === 'music' || key === 'radio') return c.editFavorites && c.search;
    if (key === 'playlists') return c.editPlaylists;
    return false;
  }

  private header(key: SectionKey, index: number, count: number, first: boolean) {
    const s = this.store;
    const layout = s.homeLayout;
    const hidden = layout.hidden.includes(key);
    const title = SECTION_TITLES[key];
    // Keep at least one section on Home: it's where press-and-hold starts editing.
    const lastShown = !hidden && layout.order.filter((k) => !layout.hidden.includes(k)).length === 1;
    return html`<div class="shead">
      <div class="title2 ellipsis">${title}</div>
      ${this.editing
        ? html`<button class="round" title="Move Up" aria-label="Move ${title} up" ?disabled=${index === 0} @click=${() => s.moveSection(key, -1)}>
              ${icon(I.up, 18)}
            </button>
            <button class="round" title="Move Down" aria-label="Move ${title} down" ?disabled=${index === count - 1} @click=${() => s.moveSection(key, 1)}>
              ${icon(I.down, 18)}
            </button>
            <button
              class="round ${hidden ? '' : 'active'}"
              title=${hidden ? 'Show on Home' : 'Hide from Home'}
              aria-label=${hidden ? `Show ${title}` : `Hide ${title}`}
              aria-pressed=${!hidden}
              ?disabled=${lastShown}
              @click=${() => s.toggleSectionHidden(key)}
            >
              ${icon(hidden ? I.eyeOff : I.eye, 18)}
            </button>`
        : nothing}
      ${first && this.editing ? html`<button class="capsule done" @click=${() => this.setEditing(false)}>Done</button>` : nothing}
    </div>`;
  }

  private addTile(key: SectionKey) {
    if (key === 'playlists') {
      return html`<button
        class="add"
        data-nodrag
        @click=${(e: Event) =>
          this.openPopover(
            { kind: 'prompt', heading: 'New Playlist', placeholder: 'Playlist name', confirmLabel: 'Create', run: (name) => this.store.createPlaylist(name) },
            (e.currentTarget as Element).querySelector('.ph') ?? (e.currentTarget as Element),
          )}
      >
        <div class="ph">${icon(I.plus, 30)}</div>
        <div class="t">New Playlist</div>
      </button>`;
    }
    return html`<button class="add" data-nodrag title="Search for music, then choose Add to Favorites" @click=${() => focusSearch(this)}>
      <div class="ph">${icon(I.favoriteAdd, 30)}</div>
      <div class="t">Add</div>
    </button>`;
  }

  private grid(key: SectionKey, items: LibraryItem[], min: number) {
    // Phones get two columns at least: shrink the tile minimum to fit.
    const m = this.width < 420 ? Math.min(min, Math.floor((this.width - 18) / 2) - 1) : min;
    return html`<div class="grid" style="--min:${m}px" data-key=${key} @pointerdown=${this.onPointerDown} @keydown=${this.onKeyDown}>
      ${repeat(
        items,
        (i) => i.id,
        (i) => html`<so-tile data-id=${i.id} .store=${this.store} .item=${i} ?editing=${this.editing}></so-tile>`,
      )}
      ${this.editing && this.canAddTo(key) ? this.addTile(key) : nothing}
    </div>`;
  }

  private inputChips(items: LibraryItem[]) {
    const s = this.store;
    const editing = this.editing;
    const removable = s.source.caps.editFavorites;
    return html`<div class="chips" data-key="inputs" @pointerdown=${this.onPointerDown} @keydown=${this.onKeyDown}>
      ${repeat(
        items,
        (i) => i.id,
        (i) => html`<span class="chip" data-id=${i.id}>
          ${editing && removable
            ? html`<span
                class="badge"
                role="button"
                data-nodrag
                title="Remove from Favorites"
                aria-label="Remove ${i.title} from Favorites"
                @click=${(e: Event) => {
                  // Every copy of this input goes (they show as one chip).
                  const copies = s.favorites.filter((f) => isInput(f) && f.title === i.title);
                  this.openPopover(removeRequest(s, copies), e.currentTarget as Element);
                }}
                >${icon(I.minus, 14)}</span
              >`
            : nothing}
          <button class="capsule" title=${editing ? `Drag to reorder ${i.title}` : `Play ${i.title}`} @click=${() => !editing && s.playItem(i)}>
            ${icon(I.input, 17)} ${i.title.replace('Audio Component: ', '')}
          </button>
        </span>`,
      )}
    </div>`;
  }

  render() {
    const s = this.store;
    const all = this.sections();
    const layout = s.homeLayout;
    const editing = this.editing;
    if (!s.visibleFavorites.length && !s.playlists.length && !editing) {
      const canSearch = s.source.caps.search && s.source.caps.editFavorites;
      return html`<div class="empty" ?data-hold=${s.libraryLoaded && s.source.caps.editPlaylists} @pointerdown=${this.onPointerDown}>
        ${icon(I.star, 40)}
        <div class="headline" style="color:var(--so-text)">${s.libraryLoaded ? 'No Favorites Yet' : 'Loading…'}</div>
        ${s.libraryLoaded
          ? html`<div>${canSearch ? 'Search for music and choose “Add to Favorites”.' : 'Add favorites in the Sonos app; they appear here.'}</div>`
          : nothing}
      </div>`;
    }
    const keys = layout.order.filter((k) => {
      if (!editing && layout.hidden.includes(k)) return false;
      if (k === 'playlists' && !s.source.caps.playlists) return false;
      return all[k].length > 0 || (editing && this.canAddTo(k));
    });
    if (!keys.length) {
      return html`<div class="allhidden" data-hold @pointerdown=${this.onPointerDown}>Nothing to show. Press and hold here to edit Home.</div>`;
    }
    const mins: Record<SectionKey, number> = { music: 150, radio: 130, playlists: 130, inputs: 0 };
    return html`<div class=${editing ? 'editing' : ''} style="display:contents">
      ${keys.map(
        (k, n) => html`<section class=${editing && layout.hidden.includes(k) ? 'off' : ''}>
          ${this.header(k, layout.order.indexOf(k), layout.order.length, n === 0)}
          ${k === 'inputs' ? this.inputChips(all[k]) : this.grid(k, all[k], mins[k])}
        </section>`,
      )}
      ${editing ? html`<div class="hint">Drag tiles to reorder them. Hidden sections only show while editing.</div>` : nothing}
    </div>`;
  }

  // ------------------------------------------------------------------ reordering tiles

  /** The draggable item (tile or chip) an event happened in, and its section. */
  private target(e: Event): { el: HTMLElement; key: SectionKey; id: string } | null {
    let el: HTMLElement | null = null;
    let key: SectionKey | null = null;
    for (const t of e.composedPath()) {
      if (!(t instanceof HTMLElement)) continue;
      if (t.hasAttribute('data-nodrag')) return null;
      // Empty states: holding them starts editing, there is nothing to drag.
      if (!el && t.hasAttribute('data-hold')) return { el: t, key: 'music', id: '' };
      if (!el && t.dataset.id) el = t;
      if (el && t.dataset.key) {
        key = t.dataset.key as SectionKey;
        break;
      }
    }
    return el && key ? { el, key, id: el.dataset.id! } : null;
  }

  private ids(key: SectionKey) {
    return this.sections()[key].map((i) => i.id);
  }

  private onPointerDown = (e: PointerEvent) => {
    this.swallowClick = false;
    if (e.button !== 0 || this.drag) return;
    const t = this.target(e);
    if (!t || (this.editing && !t.id)) return;
    const d: Drag = {
      key: t.key,
      id: t.id,
      el: t.el,
      pointerId: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      ox: t.el.offsetLeft,
      oy: t.el.offsetTop,
      x: e.clientX,
      y: e.clientY,
      active: false,
      hold: !this.editing,
    };
    this.drag = d;
    if (d.hold) {
      // Press and hold (like iOS) starts editing; with touch the tile is then picked up too.
      d.timer = window.setTimeout(() => {
        d.timer = undefined;
        this.swallowClick = true;
        navigator.vibrate?.(10);
        this.editing = true;
        if (!d.id) this.endDrag(false);
        else if (e.pointerType === 'touch') this.lift();
      }, HOLD_MS);
    } else if (e.pointerType === 'touch') {
      // Editing, touch: hold briefly to pick a tile up, so a swipe still scrolls the page.
      d.timer = window.setTimeout(() => {
        d.timer = undefined;
        this.lift();
      }, 280);
    }
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
  };

  private lift() {
    const d = this.drag;
    if (!d || d.active || !this.editing || !d.id) return;
    d.active = true;
    d.el.classList.add('lifted');
    navigator.vibrate?.(8);
    const ids = this.ids(d.key);
    this.dragOrder = { key: d.key, ids, start: ids };
  }

  private onPointerMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    d.x = e.clientX;
    d.y = e.clientY;
    const dist = Math.hypot(d.x - d.x0, d.y - d.y0);
    if (!d.active) {
      if (d.timer !== undefined) {
        // Moving before the hold completes is a scroll (touch) or an ordinary click (mouse).
        if (dist > (e.pointerType === 'touch' ? 8 : HOLD_SLOP)) this.endDrag(false);
        return;
      }
      if (dist < 5) return;
      this.lift();
    }
    e.preventDefault();
    this.place();
    // Over another tile of the same section: take its place.
    const order = this.dragOrder;
    if (!order) return;
    const container = d.el.parentElement!;
    const over = [...container.querySelectorAll<HTMLElement>(':scope > [data-id]')].find((el) => {
      if (el === d.el) return false;
      const r = el.getBoundingClientRect();
      return d.x >= r.left && d.x <= r.right && d.y >= r.top && d.y <= r.bottom;
    });
    if (!over) return;
    const from = order.ids.indexOf(d.id);
    const to = order.ids.indexOf(over.dataset.id!);
    if (from < 0 || to < 0 || from === to) return;
    const ids = [...order.ids];
    ids.splice(from, 1);
    ids.splice(to, 0, d.id);
    this.recordFlip(container);
    this.dragOrder = { ...order, ids };
  }

  /** Keeps the lifted tile under the pointer wherever the layout has moved it. */
  private place() {
    const d = this.drag;
    if (!d?.active) return;
    const dx = d.x - d.x0 - (d.el.offsetLeft - d.ox);
    const dy = d.y - d.y0 - (d.el.offsetTop - d.oy);
    d.el.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  private recordFlip(container: HTMLElement) {
    this.flip = new Map([...container.querySelectorAll<HTMLElement>(':scope > [data-id]')].map((el) => [el, el.getBoundingClientRect()]));
  }

  protected updated(changed: PropertyValues<this>) {
    super.updated(changed);
    this.place();
    // Slide the tiles that made room into their new places.
    const flip = this.flip;
    this.flip = undefined;
    if (!flip) return;
    for (const [el, before] of flip) {
      if (el === this.drag?.el) continue;
      const after = el.getBoundingClientRect();
      const dx = before.left - after.left;
      const dy = before.top - after.top;
      if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' });
    }
  }

  private onPointerUp = (e: PointerEvent) => {
    if (this.drag && e.pointerId === this.drag.pointerId) this.endDrag(true);
  };
  private onPointerCancel = (e: PointerEvent) => {
    if (this.drag && e.pointerId === this.drag.pointerId) this.endDrag(false);
  };

  private endDrag(commit: boolean) {
    const d = this.drag;
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    if (!d) return;
    clearTimeout(d.timer);
    this.drag = undefined;
    d.el.classList.remove('lifted');
    d.el.style.transform = '';
    const order = this.dragOrder;
    if (d.active && order) {
      if (commit && order.ids.join('\n') !== order.start?.join('\n')) this.store.setTileOrder(order.key, order.ids);
      this.dragOrder = null;
      // The click that ends a mouse drag must not reach the tile.
      this.swallowClick = true;
    }
    // A click only follows right away; don't let a stale flag eat a later one.
    if (this.swallowClick) setTimeout(() => (this.swallowClick = false), 400);
  }

  /** ← → (or ↑ ↓) on a focused tile moves it while editing. */
  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.editing) return;
    const delta = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
    if (!delta) return;
    const t = this.target(e);
    if (!t) return;
    e.preventDefault();
    const ids = this.ids(t.key);
    const from = ids.indexOf(t.id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= ids.length) return;
    ids.splice(from, 1);
    ids.splice(to, 0, t.id);
    this.store.setTileOrder(t.key, ids);
    // Keep focus on the moved tile.
    this.updateComplete.then(() => {
      const el = this.renderRoot.querySelector<HTMLElement>(`[data-key="${t.key}"] > [data-id="${CSS.escape(t.id)}"]`);
      (el?.shadowRoot?.querySelector<HTMLElement>('button') ?? el?.querySelector<HTMLElement>('button'))?.focus();
    });
  };
}

declare global {
  interface HTMLElementTagNameMap {
    'so-tile': Tile;
    'so-item-menu': ItemMenu;
    'so-home': Home;
  }
}
