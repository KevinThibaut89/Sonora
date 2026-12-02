import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { formatTime, type LibraryItem, type MediaItem, type QueueItem } from '../model';
import { isMedia } from '../store';
import { StoreElement, type MenuAction } from './base';
import { I, icon } from './icons';
import { shared } from './styles';
import './artwork';

/** Look of the small action menus (item menu, search-result menu, add-to-playlist). */
export const menuCss = css`
  :host {
    display: flex;
    flex-direction: column;
    padding: 6px;
    min-width: 210px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 10px 6px;
    font-size: 12px;
    color: var(--so-secondary);
  }
  .head .back {
    width: 22px;
    height: 22px;
    margin: -4px 0 -4px -6px;
    border-radius: 50%;
    display: grid;
    place-items: center;
  }
  .head .back:hover {
    background: var(--so-fill-hover);
    color: var(--so-text);
  }
  .item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 8px;
    font-size: 14px;
    text-align: left;
    width: 100%;
  }
  .item:hover:not(:disabled) {
    background: var(--so-accent);
    color: white;
  }
  .item.destructive {
    color: #ff6961;
  }
  .item.destructive:hover {
    background: #ff453a;
    color: white;
  }
  .item .ellipsis {
    flex: 1;
  }
  .note {
    padding: 6px 10px 8px;
    font-size: 12px;
    color: var(--so-tertiary);
  }
  .group {
    padding: 8px 10px 2px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.03em;
    color: var(--so-tertiary);
    text-transform: uppercase;
  }
  .spin {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.2);
    border-top-color: white;
    animation: spin 0.8s linear infinite;
    margin: 6px 10px;
  }
  @keyframes spin {
    to {
      transform: rotate(1turn);
    }
  }
`;

/** A name field with Cancel / OK (inline in a menu or as its own popover). Fires `submit` / `cancel`. */
@customElement('so-prompt')
export class Prompt extends LitElement {
  @property() heading = '';
  @property() placeholder = 'Name';
  @property() value = '';
  @property() confirmLabel = 'Create';
  @query('input') private input!: HTMLInputElement;
  @state() private text = '';

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 10px;
        min-width: 220px;
      }
      .h {
        font-size: 13px;
        font-weight: 600;
      }
      input {
        height: 34px;
        padding: 0 12px;
        border-radius: 10px;
        border: 0.5px solid var(--so-hairline);
        background: rgba(0, 0, 0, 0.25);
        color: var(--so-text);
        font: inherit;
        font-size: 14px;
        outline: none;
        width: 100%;
      }
      input:focus {
        border-color: var(--so-accent);
      }
      .buttons {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
    `,
  ];

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('value')) this.text = this.value;
  }

  firstUpdated() {
    // After the popover's entrance animation has started, so the caret shows.
    requestAnimationFrame(() => {
      this.input?.focus();
      this.input?.select();
    });
  }

  private submit(e?: Event) {
    e?.preventDefault();
    const name = this.text.trim();
    if (!name) return;
    this.dispatchEvent(new CustomEvent<string>('submit', { detail: name }));
  }

  private cancel() {
    this.dispatchEvent(new CustomEvent('cancel'));
  }

  render() {
    return html`<form @submit=${(e: Event) => this.submit(e)}>
      ${this.heading ? html`<div class="h" style="margin-bottom:10px">${this.heading}</div>` : nothing}
      <input
        .value=${this.text}
        placeholder=${this.placeholder}
        aria-label=${this.heading || this.placeholder}
        maxlength="100"
        @input=${(e: Event) => (this.text = (e.target as HTMLInputElement).value)}
        @keydown=${(e: KeyboardEvent) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            this.cancel();
          }
        }}
      />
      <div class="buttons" style="margin-top:10px">
        <button type="button" class="capsule" @click=${() => this.cancel()}>Cancel</button>
        <button type="submit" class="capsule prominent" ?disabled=${!this.text.trim()}>${this.confirmLabel}</button>
      </div>
    </form>`;
  }
}

/** A heading and a list of actions; picking one fires `pick` with its index. */
@customElement('so-actions')
export class Actions extends LitElement {
  @property() heading = '';
  @property({ attribute: false }) actions: MenuAction[] = [];
  static styles = [shared, menuCss];

  render() {
    return html`${this.heading ? html`<div class="head"><span class="ellipsis">${this.heading}</span></div>` : nothing}
    ${this.actions.map(
      (a, n) => html`<button class="item" @click=${() => this.dispatchEvent(new CustomEvent<number>('pick', { detail: n }))}>
        ${icon(a.icon, 18)}<span class="ellipsis">${a.label}</span>
      </button>`,
    )}`;
  }
}

/** "Are you sure?" with a destructive button. Fires `confirm` / `cancel`. */
@customElement('so-confirm')
export class Confirm extends LitElement {
  @property() heading = '';
  @property() message = '';
  @property() confirmLabel = 'Delete';

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 12px;
        min-width: 220px;
      }
      .h {
        font-size: 14px;
        font-weight: 600;
      }
      .m {
        font-size: 13px;
        color: var(--so-secondary);
      }
      .buttons {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 8px;
      }
      .danger {
        background: #ff453a;
        color: white;
        border-color: transparent;
      }
      .danger:hover {
        background: #ff5a50 !important;
      }
    `,
  ];

  firstUpdated() {
    requestAnimationFrame(() => this.renderRoot.querySelector<HTMLElement>('.danger')?.focus());
  }

  render() {
    return html`${this.heading ? html`<div class="h">${this.heading}</div>` : nothing}
      ${this.message ? html`<div class="m">${this.message}</div>` : nothing}
      <div class="buttons">
        <button class="capsule" @click=${() => this.dispatchEvent(new CustomEvent('cancel'))}>Cancel</button>
        <button class="capsule danger" @click=${() => this.dispatchEvent(new CustomEvent('confirm'))}>${this.confirmLabel}</button>
      </div>`;
  }
}

/**
 * Second step of an item menu: pick a Sonos playlist (or make a new one) and, for search
 * results, one of your own playlists on that service. Fires `back`; closes the popover when done.
 */
@customElement('so-add-to-playlist')
export class AddToPlaylist extends StoreElement {
  @property({ attribute: false }) what!: MediaItem | LibraryItem;
  @state() private naming: 'sonos' | 'service' | null = null;
  @state() private mine: MediaItem[] | null = null;
  @state() private mineError: string | null = null;

  static styles = [shared, menuCss];

  connectedCallback() {
    super.connectedCallback();
    const w = this.what;
    if (isMedia(w) && this.src.caps.servicePlaylists) {
      this.store
        .servicePlaylists(w.serviceId)
        .then((list) => (this.mine = list.filter((p) => p.id !== w.id)))
        .catch((e) => {
          this.mine = [];
          this.mineError = e instanceof Error ? e.message : String(e);
        });
    }
  }

  private done() {
    this.closePopover();
  }

  private add(p: LibraryItem) {
    this.store.addToPlaylist(p, this.what);
    this.done();
  }

  private addMine(p: MediaItem) {
    if (isMedia(this.what)) this.store.addToServicePlaylist(p, this.what);
    this.done();
  }

  private create(name: string) {
    const w = this.what;
    if (this.naming === 'service' && isMedia(w)) this.store.createServicePlaylist(w.serviceId, name, w);
    else this.store.addToNewPlaylist(name, w);
    this.done();
  }

  render() {
    const s = this.store;
    const w = this.what;
    const media = isMedia(w);
    const service = media ? s.serviceName(w.serviceId) : '';
    if (this.naming) {
      return html`<so-prompt
        heading=${this.naming === 'service' ? `New ${service} Playlist` : 'New Sonos Playlist'}
        placeholder="Playlist name"
        confirmLabel="Create"
        @submit=${(e: CustomEvent<string>) => this.create(e.detail)}
        @cancel=${() => (this.naming = null)}
      ></so-prompt>`;
    }
    const sonos = s.source.caps.editPlaylists;
    const lists = s.playlists.filter((p) => p.id !== (media ? '' : w.id));
    return html`<div class="head">
        <button class="back" title="Back" aria-label="Back" @click=${() => this.dispatchEvent(new CustomEvent('back'))}>${icon(I.left, 18)}</button>
        <span class="ellipsis">Add “${w.title}” to</span>
      </div>
      ${sonos
        ? html`${media && s.source.caps.servicePlaylists ? html`<div class="group">Sonos Playlists</div>` : nothing}
            ${lists.map((p) => html`<button class="item" @click=${() => this.add(p)}>${icon(I.playlist, 18)}<span class="ellipsis">${p.title}</span></button>`)}
            <button class="item" @click=${() => (this.naming = 'sonos')}>${icon(I.plus, 18)} ${media ? 'New Sonos Playlist…' : 'New Playlist…'}</button>`
        : nothing}
      ${media && s.source.caps.servicePlaylists
        ? html`<div class="group">${service}</div>
            ${this.mine == null
              ? html`<div class="spin" aria-label="Loading"></div>`
              : this.mine.map((p) => html`<button class="item" @click=${() => this.addMine(p)}>${icon(I.playlist, 18)}<span class="ellipsis">${p.title}</span></button>`)}
            ${this.mineError ? html`<div class="note ellipsis" title=${this.mineError}>${this.mineError}</div>` : nothing}
            <button class="item" @click=${() => (this.naming = 'service')}>${icon(I.plus, 18)} New ${service} Playlist…</button>`
        : nothing}`;
  }
}

/**
 * Pointer-driven reordering of a vertical list (mouse, pen and touch). Rows are the children
 * with `data-index`; the handle is any element with `data-handle` inside a row.
 */
function trackVerticalDrag(e: PointerEvent, row: HTMLElement, onDrop: (from: number, to: number) => void) {
  const list = row.parentElement!;
  const rows = [...list.querySelectorAll<HTMLElement>(':scope > [data-index]')];
  const from = rows.indexOf(row);
  const startY = e.clientY;
  const h = row.getBoundingClientRect().height;
  let to = from;
  const handle = e.currentTarget as HTMLElement;
  handle.setPointerCapture(e.pointerId);
  row.classList.add('dragging');
  const move = (ev: PointerEvent) => {
    const dy = ev.clientY - startY;
    to = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / h)));
    row.style.transform = `translateY(${dy}px)`;
    rows.forEach((r, n) => {
      if (r === row) return;
      const shift = from < to && n > from && n <= to ? -h : from > to && n >= to && n < from ? h : 0;
      r.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  };
  const end = () => {
    handle.removeEventListener('pointermove', move);
    handle.removeEventListener('pointerup', end);
    handle.removeEventListener('pointercancel', end);
    // Snap back without animating: the list re-renders in its new order right away.
    rows.forEach((r) => {
      r.style.transition = 'none';
      r.style.transform = '';
    });
    requestAnimationFrame(() => requestAnimationFrame(() => rows.forEach((r) => (r.style.transition = ''))));
    row.classList.remove('dragging');
    if (to !== from) onDrop(from, to);
  };
  handle.addEventListener('pointermove', move);
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
}

/** A Sonos playlist: rename, play, remove and reorder tracks, delete. */
@customElement('so-playlist-detail')
export class PlaylistDetail extends StoreElement {
  @property({ attribute: false }) item!: LibraryItem;
  @state() private tracks: QueueItem[] | null = null;
  @state() private error: string | null = null;
  @state() private step: 'list' | 'rename' | 'delete' = 'list';

  static styles = [
    shared,
    menuCss,
    css`
      :host {
        padding: 0;
        min-width: 0;
      }
      header {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px 16px 10px;
      }
      header so-artwork {
        width: 56px;
      }
      .title {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
      }
      .name {
        font-size: 19px;
        font-weight: 700;
        max-width: 100%;
        text-align: left;
        border-radius: 6px;
      }
      .editable:hover {
        background: var(--so-fill);
      }
      .actions {
        display: flex;
        gap: 8px;
        padding: 0 16px 10px;
      }
      .list {
        padding: 0 6px;
        display: flex;
        flex-direction: column;
      }
      .row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 5px 8px;
        border-radius: 10px;
        background: transparent;
        transition: transform 0.18s ease;
      }
      .row:hover {
        background: rgba(255, 255, 255, 0.05);
      }
      .row.dragging {
        transition: none;
        background: rgba(60, 60, 72, 0.92);
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
        position: relative;
        z-index: 2;
      }
      .row so-artwork {
        width: 34px;
      }
      .meta {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .t {
        font-size: 14px;
      }
      .dur {
        font-size: 12px;
        color: var(--so-tertiary);
        font-variant-numeric: tabular-nums;
      }
      .rm,
      .grip {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        color: var(--so-secondary);
        flex: none;
      }
      .rm:hover {
        background: var(--so-fill);
        color: var(--so-text);
      }
      .grip {
        cursor: grab;
        touch-action: none;
        color: var(--so-tertiary);
      }
      .grip:focus-visible {
        color: var(--so-text);
      }
      footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 16px 14px;
        font-size: 12px;
        color: var(--so-secondary);
      }
      .empty {
        padding: 26px 20px 30px;
        text-align: center;
        color: var(--so-secondary);
        font-size: 14px;
      }
      .center {
        display: grid;
        place-items: center;
        padding: 30px;
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.load();
  }

  private async load() {
    try {
      this.tracks = await this.store.playlistTracks(this.item.id);
      this.error = null;
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
      this.tracks ??= [];
    }
  }

  /** The current entry from the store (its title follows renames). */
  private get current(): LibraryItem {
    return this.store.playlists.find((p) => p.id === this.item.id) ?? this.item;
  }

  private async removeTrack(t: QueueItem) {
    this.tracks = (this.tracks ?? []).filter((x) => x !== t).map((x, n) => ({ ...x, position: n + 1 }));
    await this.store.removeFromPlaylist(this.current, [t.position]);
    this.load();
  }

  private async move(from: number, to: number) {
    // from / to are 0-based list indexes here.
    const list = [...(this.tracks ?? [])];
    const [t] = list.splice(from, 1);
    list.splice(to, 0, t);
    this.tracks = list.map((x, n) => ({ ...x, position: n + 1 }));
    await this.store.moveInPlaylist(this.current, from + 1, to + 1);
    this.load();
  }

  private onKey(e: KeyboardEvent, index: number) {
    const n = this.tracks?.length ?? 0;
    const to = e.key === 'ArrowUp' ? index - 1 : e.key === 'ArrowDown' ? index + 1 : -1;
    if (to < 0 || to >= n) return;
    e.preventDefault();
    this.move(index, to).then(() => this.renderRoot.querySelectorAll<HTMLElement>('.grip')[to]?.focus());
  }

  private row(t: QueueItem, index: number) {
    const editable = this.src.caps.editPlaylists;
    return html`<div class="row" data-index=${index}>
      ${editable
        ? html`<span
            class="grip"
            role="button"
            tabindex="0"
            title="Drag to reorder (or use ↑ ↓)"
            aria-label="Move ${t.title}"
            @pointerdown=${(e: PointerEvent) => {
              e.preventDefault();
              trackVerticalDrag(e, (e.currentTarget as HTMLElement).closest('.row')!, (f, to) => this.move(f, to));
            }}
            @keydown=${(e: KeyboardEvent) => this.onKey(e, index)}
            >${icon(I.drag, 18)}</span
          >`
        : nothing}
      <so-artwork .url=${this.src.artUrl(t.artUrl)} .seed=${t.album ?? t.title} radius="5"></so-artwork>
      <div class="meta">
        <span class="t ellipsis">${t.title}</span>
        ${t.artist ? html`<span class="caption secondary ellipsis">${t.artist}</span>` : nothing}
      </div>
      ${t.durationSecs > 0 ? html`<span class="dur">${formatTime(t.durationSecs)}</span>` : nothing}
      ${editable
        ? html`<button class="rm" title="Remove from Playlist" aria-label="Remove ${t.title}" @click=${() => this.removeTrack(t)}>${icon(I.close, 16)}</button>`
        : nothing}
    </div>`;
  }

  render() {
    const p = this.current;
    const caps = this.src.caps;
    if (this.step === 'rename') {
      return html`<so-prompt
        heading="Rename Playlist"
        .value=${p.title}
        confirmLabel="Rename"
        @submit=${(e: CustomEvent<string>) => {
          this.store.renamePlaylist(p, e.detail);
          this.step = 'list';
        }}
        @cancel=${() => (this.step = 'list')}
      ></so-prompt>`;
    }
    if (this.step === 'delete') {
      return html`<so-confirm
        heading="Delete “${p.title}”?"
        message="The playlist is removed from your Sonos system."
        confirmLabel="Delete Playlist"
        @confirm=${() => {
          this.store.deletePlaylist(p);
          this.closePopover();
        }}
        @cancel=${() => (this.step = 'list')}
      ></so-confirm>`;
    }
    const tracks = this.tracks;
    const total = (tracks ?? []).reduce((a, b) => a + b.durationSecs, 0);
    return html`<header>
        <so-artwork .url=${this.src.artUrl(p.artUrl)} .icon=${I.playlist} .seed=${p.title} radius="10"></so-artwork>
        <div class="title">
          ${caps.editPlaylists
            ? html`<button class="name ellipsis editable" title="Rename" @click=${() => (this.step = 'rename')}>${p.title}</button>`
            : html`<div class="name ellipsis">${p.title}</div>`}
          <span class="caption secondary">Sonos Playlist</span>
        </div>
      </header>
      <div class="actions">
        <button class="capsule prominent" ?disabled=${!tracks?.length} @click=${() => {
          this.store.playItem(p, 'replaceQueue');
          this.closePopover();
        }}>${icon(I.play, 16)} Play</button>
        ${caps.queueActions
          ? html`<button class="capsule" ?disabled=${!tracks?.length} @click=${() => {
              this.store.playItem(p, 'addToEnd');
              this.closePopover();
            }}>${icon(I.addToQueue, 16)} Add to Queue</button>`
          : nothing}
      </div>
      ${tracks == null
        ? html`<div class="center"><div class="spin"></div></div>`
        : this.error
          ? html`<div class="empty">${icon(I.alert, 18)} ${this.error}</div>`
          : tracks.length === 0
            ? html`<div class="empty">This playlist is empty. Add songs from search results or favorites with “Add to Playlist”.</div>`
            : html`<div class="list">${tracks.map((t, n) => this.row(t, n))}</div>`}
      <footer>
        <span>${tracks?.length ? `${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'}${total > 0 ? ` · ${formatTime(total)}` : ''}` : ''}</span>
        ${caps.editPlaylists ? html`<button class="capsule destructive" @click=${() => (this.step = 'delete')}>${icon(I.trash, 16)} Delete Playlist</button>` : nothing}
      </footer>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'so-prompt': Prompt;
    'so-confirm': Confirm;
    'so-actions': Actions;
    'so-add-to-playlist': AddToPlaylist;
    'so-playlist-detail': PlaylistDetail;
  }
}
