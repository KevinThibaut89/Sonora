import { css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { formatTime, isPlaying, type QueueItem } from '../model';
import { StoreElement } from './base';
import { I, icon } from './icons';
import { shared } from './styles';
import './artwork';
import './editing';

/** Up Next: the selected group's queue. Click plays; ✕ removes. */
@customElement('so-queue')
export class Queue extends StoreElement {
  @state() private menu = false;
  /** Asking for the name to save the queue under. */
  @state() private saving = false;
  /** The row selected with a mouse (a double click plays it). */
  @state() private selected: number | null = null;
  private pointer = '';

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        min-height: 0;
        max-height: inherit;
      }
      header {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 14px 16px 8px;
        position: relative;
      }
      header .meta {
        flex: 1;
        min-width: 0;
      }
      .h {
        font-size: 19px;
        font-weight: 700;
      }
      .menu {
        position: absolute;
        right: 12px;
        top: 46px;
        z-index: 2;
        min-width: 200px;
        padding: 6px;
        border-radius: 12px;
        background: rgba(44, 44, 52, 0.96);
        border: 0.5px solid var(--so-hairline);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
        display: flex;
        flex-direction: column;
      }
      .menu button {
        text-align: left;
        padding: 8px 10px;
        border-radius: 8px;
        font-size: 14px;
      }
      .menu button:hover:not(:disabled) {
        background: var(--so-accent);
        color: white;
      }
      .save {
        margin: 0 10px 8px;
        border-radius: 14px;
        background: var(--so-fill);
      }
      .list {
        position: relative;
        flex: 1;
        min-height: 0;
        padding: 0 6px;
      }
      .row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 5px 8px;
        border-radius: 10px;
        width: 100%;
        text-align: left;
      }
      .row:hover {
        background: rgba(255, 255, 255, 0.05);
      }
      .row.current {
        background: rgba(255, 255, 255, 0.1);
      }
      .row {
        cursor: default;
        -webkit-user-select: none;
        user-select: none;
      }
      .row.selected {
        background: rgba(255, 255, 255, 0.16);
      }
      .thumb .hplay {
        position: absolute;
        inset: 0;
        border-radius: 5px;
        background: rgba(0, 0, 0, 0.45);
        display: grid;
        place-items: center;
        color: white;
        opacity: 0;
        transition: opacity 0.15s;
        cursor: pointer;
      }
      .row:hover .hplay {
        opacity: 1;
      }
      @media (hover: none) {
        .thumb .hplay {
          display: none;
        }
      }
      .thumb {
        position: relative;
        width: 34px;
        flex: none;
      }
      .thumb .over {
        position: absolute;
        inset: 0;
        border-radius: 5px;
        background: rgba(0, 0, 0, 0.45);
        display: grid;
        place-items: center;
        color: white;
      }
      .meta2 {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .t {
        font-size: 14px;
      }
      .current .t {
        font-weight: 600;
      }
      .past .t {
        color: var(--so-secondary);
      }
      .dur {
        font-size: 12px;
        color: var(--so-tertiary);
        font-variant-numeric: tabular-nums;
      }
      .rm {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        color: var(--so-secondary);
        opacity: 0;
        flex: none;
      }
      .row:hover .rm,
      .rm:focus-visible {
        opacity: 1;
      }
      @media (hover: none) {
        .rm {
          opacity: 0.7;
        }
      }
      .rm:hover {
        background: var(--so-fill);
        color: var(--so-text);
      }
      footer {
        padding: 10px 16px 12px;
        font-size: 12px;
        color: var(--so-secondary);
      }
      .empty {
        padding: 40px 20px 50px;
        text-align: center;
        color: var(--so-secondary);
        display: grid;
        gap: 6px;
        justify-items: center;
      }
    `,
  ];

  private row(item: QueueItem, current: number | null, playing: boolean) {
    const isCur = item.position === current;
    const past = current != null && item.position < current;
    const details = this.src.caps.queueDetails;
    // With a mouse a click selects and a double click plays; a tap or Enter plays right away.
    const play = () => this.store.playQueue(item.position);
    return html`<div class="row ${isCur ? 'current' : ''} ${past ? 'past' : ''} ${this.selected === item.position ? 'selected' : ''}" role="button" tabindex="0"
      title=${item.title}
      @pointerdown=${(e: PointerEvent) => (this.pointer = e.pointerType)}
      @click=${() => (this.pointer === 'mouse' ? (this.selected = item.position) : play())}
      @dblclick=${() => this.pointer === 'mouse' && play()}
      @keydown=${(e: KeyboardEvent) => e.key === 'Enter' && play()}>
      <div class="thumb">
        <so-artwork .url=${this.src.artUrl(item.artUrl)} .seed=${details ? undefined : item.album ?? item.title} radius="5"></so-artwork>
        ${isCur
          ? html`<div class="over"><span class="eq-bars ${playing ? 'on' : ''}"><i></i><i></i><i></i></span></div>`
          : html`<span class="hplay" title="Play ${item.title}" @click=${(e: Event) => {
              e.stopPropagation();
              play();
            }} @dblclick=${(e: Event) => e.stopPropagation()}>${icon(I.play, 16)}</span>`}
      </div>
      <div class="meta2">
        <span class="t ellipsis">${item.title}</span>
        ${item.artist ? html`<span class="caption secondary ellipsis">${item.artist}</span>` : nothing}
      </div>
      ${item.durationSecs > 0 ? html`<span class="dur">${formatTime(item.durationSecs)}</span>` : nothing}
      <button class="rm" title="Remove from Queue" aria-label="Remove ${item.title}" @click=${(e: Event) => {
        e.stopPropagation();
        this.store.removeFromQueue(item.position);
      }}>${icon(I.close, 16)}</button>
    </div>`;
  }

  render() {
    const s = this.store;
    const g = s.selectedGroup;
    const q = s.queue;
    const current = g?.source === 'queue' ? g.queuePosition : null;
    const total = q.reduce((a, b) => a + b.durationSecs, 0);
    return html`
      <header>
        <div class="meta">
          <div class="h">Up Next</div>
          ${g ? html`<div class="caption secondary ellipsis">${g.name}</div>` : nothing}
        </div>
        <button class="round" title="Queue options" aria-expanded=${this.menu} @click=${() => (this.menu = !this.menu)}>${icon(I.more, 18)}</button>
        ${this.menu && g
          ? html`<div class="menu" @click=${() => (this.menu = false)}>
              ${this.src.caps.crossfade
                ? html`<button ?disabled=${g.source !== 'queue'} @click=${() => s.setCrossfade(g, !g.crossfade)}>${g.crossfade ? '✓ ' : ''}Crossfade</button>`
                : nothing}
              ${this.src.caps.editPlaylists
                ? html`<button ?disabled=${!q.length} @click=${() => (this.saving = true)}>Save Queue as Playlist…</button>`
                : nothing}
              <button class="destructive" style="color:#ff6961" ?disabled=${!q.length} @click=${() => s.clearQueue()}>Clear Queue</button>
            </div>`
          : nothing}
      </header>
      ${this.saving
        ? html`<so-prompt
            class="save"
            heading="Save Queue as Playlist"
            placeholder="Playlist name"
            confirmLabel="Save"
            @submit=${(e: CustomEvent<string>) => {
              this.saving = false;
              s.saveQueueAsPlaylist(e.detail);
            }}
            @cancel=${() => (this.saving = false)}
          ></so-prompt>`
        : nothing}
      ${q.length === 0
        ? html`<div class="empty">${icon(I.playlist, 36)}<div class="headline" style="color:var(--so-text)">Queue Is Empty</div><div>Play a favorite or playlist to fill it.</div></div>`
        : html`<div class="list scroll">${q.map((i) => this.row(i, current, !!g && isPlaying(g)))}</div>
            <footer>${q.length} ${q.length === 1 ? 'song' : 'songs'}${total > 0 ? ` · ${formatTime(total)}` : ''}</footer>`}
    `;
  }

  updated() {
    // Bring the current song into view the first time the list renders.
    if (this.scrolled) return;
    const list = this.renderRoot.querySelector<HTMLElement>('.list');
    const cur = this.renderRoot.querySelector<HTMLElement>('.row.current');
    if (list && cur) {
      list.scrollTop = Math.max(0, cur.offsetTop - list.clientHeight / 2 + cur.offsetHeight / 2);
      this.scrolled = true;
    }
  }
  private scrolled = false;
}
