import { css, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { formatTime, type RoomGroup } from '../model';
import { StoreElement } from './base';
import { I, icon, roomIcon, sourceIcon, volumeIcon } from './icons';
import { shared } from './styles';
import './artwork';
import './controls';

/**
 * The always-visible player along the bottom. The transport is always exactly centered:
 * the side columns share what's left equally and truncate instead of pushing it.
 *  - wide (≥ 1050 px): three columns, inline scrubber under the transport, volume slider inline
 *  - compact: one row, progress as a thin line on top, volume behind a button
 *  - phone (< 560 px): two rows (song + rooms, then transport), same rules
 */
@customElement('so-player-bar')
export class PlayerBar extends StoreElement {
  @property({ type: Number }) width = 1200;
  @property({ type: Boolean }) expanded = false;
  @property({ type: String }) open: string | null = null;

  static styles = [
    shared,
    css`
      :host {
        display: block;
      }
      .bar {
        position: relative;
        border-radius: var(--so-radius);
        padding: 0 14px;
        transition: background 0.3s;
      }
      .row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
        align-items: center;
        column-gap: 14px;
        height: 96px;
      }
      .wide .row {
        grid-template-columns: minmax(0, 1fr) 460px minmax(0, 1fr);
      }
      .center {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 4px;
      }
      .left {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }
      .right {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        min-width: 0;
      }
      .art {
        position: relative;
        width: 60px;
        height: 60px;
        flex: none;
        border-radius: 10px;
        box-shadow: 0 3px 12px rgba(0, 0, 0, 0.3);
      }
      .art so-artwork {
        width: 100%;
        height: 100%;
      }
      .art .chev {
        position: absolute;
        top: 3px;
        right: 3px;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: rgba(30, 30, 36, 0.6);
        backdrop-filter: blur(8px);
        opacity: 0;
        transition: opacity 0.15s;
      }
      .art:hover .chev,
      .art:focus-visible .chev {
        opacity: 1;
      }
      .meta {
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .title {
        font-size: 15px;
        font-weight: 600;
      }
      .sub {
        font-size: 13px;
        color: var(--so-secondary);
      }
      .from {
        font-size: 11px;
        color: var(--so-secondary);
        opacity: 0.8;
      }
      .pill {
        max-width: 100%;
        flex: 0 1 auto;
        min-width: 0;
      }
      .pill .name {
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .pill .chevs {
        color: var(--so-secondary);
      }
      so-group-volume {
        width: 180px;
        flex: none;
        margin-left: 4px;
      }
      .progress {
        position: absolute;
        left: 18px;
        right: 18px;
        top: 3px;
      }
      /* ---- phone */
      .phone {
        padding: 10px 14px 12px;
      }
      .phone .top {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        padding-top: 6px;
      }
      .phone .art {
        width: 50px;
        height: 50px;
      }
      .phone .meta {
        flex: 1;
      }
      .phone .row {
        height: auto;
        margin-top: 10px;
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      }
      .phone .lside {
        display: flex;
        gap: 8px;
      }
      .phone .progress {
        left: 22px;
        right: 22px;
        top: 0;
      }
      .sleep-badge {
        font-size: 10px;
        font-weight: 600;
        margin-left: 2px;
      }
    `,
  ];

  private toggle(kind: string, e: Event) {
    if (this.open === kind) this.closePopover();
    else this.openPopover({ kind } as never, e.currentTarget as Element);
  }

  private nowPlaying(g: RoomGroup) {
    const t = g.track;
    const sub = t?.artist ?? t?.station;
    return html`<button
        class="art"
        title=${this.expanded ? 'Hide Now Playing' : 'Show Now Playing'}
        aria-expanded=${this.expanded}
        @click=${() => this.dispatchEvent(new CustomEvent('toggle-expanded', { bubbles: true, composed: true }))}
      >
        <so-artwork .url=${this.src.artUrl(t?.artUrl)} .icon=${sourceIcon(g.source)} .seed=${t?.station ?? t?.title} radius="10"></so-artwork>
        <span class="chev">${icon(this.expanded ? I.down : I.up, 14)}</span>
      </button>
      <div class="meta">
        <div class="title ellipsis">${t?.title || 'Nothing Playing'}</div>
        ${sub && sub !== t?.title ? html`<div class="sub ellipsis">${sub}</div>` : nothing}
        ${g.playingFrom
          ? html`<div class="from ellipsis" title="Playing from ${g.playingFrom.kind} ${g.playingFrom.title}">${g.playingFrom.kind} · ${g.playingFrom.title}</div>`
          : nothing}
      </div>`;
  }

  private roomsPill(g: RoomGroup, showName: boolean) {
    const limit = this.width >= 1050 ? 24 : 14;
    const name = g.name.length > limit ? g.name.slice(0, limit - 1) + '…' : g.name;
    return html`<button
      class="capsule pill ${this.open === 'rooms' ? 'active' : ''}"
      title="Choose rooms"
      aria-label="Rooms: ${g.name}"
      @click=${(e: Event) => this.toggle('rooms', e)}
    >
      ${icon(roomIcon(this.store.coordinator(g)), 15)} ${showName ? html`<span class="name">${name}</span>` : nothing}
      <span class="chevs">${icon(I.updown, 14)}</span>
    </button>`;
  }

  private clockButton(g: RoomGroup) {
    const r = this.store.sleepRemaining(g);
    const active = this.open === 'clock' || r != null;
    return html`<button
      class="round ${active ? 'active' : ''}"
      title=${r != null ? `Sleep in ${formatTime(r)}` : 'Sleep timer & alarms'}
      @click=${(e: Event) => this.toggle('clock', e)}
    >
      ${icon(r != null ? I.sleep : I.timer, 18)}
    </button>`;
  }

  private volumeButton(g: RoomGroup) {
    return html`<button class="round ${this.open === 'volumes' ? 'active' : ''}" title="Volume" @click=${(e: Event) => this.toggleVolumes(e)}>
      ${icon(volumeIcon(g.volume, g.muted), 18)}
    </button>`;
  }

  private toggleVolumes(e: Event) {
    if (this.open === 'volumes') this.closePopover();
    else this.openPopover({ kind: 'volumes', showGroupVolume: true }, e.currentTarget as Element);
  }

  render() {
    const g = this.store.selectedGroup;
    if (!g) return nothing;
    const w = this.width;
    if (w < 560) {
      return html`<div class="bar glass phone">
        <so-progress-line class="progress" .store=${this.store} .group=${g}></so-progress-line>
        <div class="top">
          ${this.nowPlaying(g)}
          ${this.roomsPill(g, false)}
        </div>
        <div class="row">
          <div class="lside">${this.clockButton(g)}</div>
          <so-transport .store=${this.store} .group=${g}></so-transport>
          <div class="right">${this.volumeButton(g)}</div>
        </div>
      </div>`;
    }
    const wide = w >= 1050;
    return html`<div class="bar glass ${wide ? 'wide' : 'compact'}">
      ${wide ? nothing : html`<so-progress-line class="progress" .store=${this.store} .group=${g}></so-progress-line>`}
      <div class="row">
        <div class="left">${this.nowPlaying(g)}</div>
        <div class="center">
          ${wide
            ? html`<so-transport .store=${this.store} .group=${g} modes></so-transport>
                <so-inline-scrubber .store=${this.store} .group=${g}></so-inline-scrubber>`
            : html`<so-transport .store=${this.store} .group=${g}></so-transport>`}
        </div>
        <div class="right">
          ${this.roomsPill(g, w >= 760)} ${this.clockButton(g)}
          ${wide ? html`<so-group-volume .store=${this.store} .group=${g}></so-group-volume>` : this.volumeButton(g)}
        </div>
      </div>
    </div>`;
  }
}
