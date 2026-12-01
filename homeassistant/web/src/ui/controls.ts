import { css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { elapsed, formatTime, isLive, isPlaying, type RoomGroup } from '../model';
import { StoreElement } from './base';
import { I, icon, volumeIcon } from './icons';
import { shared } from './styles';
import './slider';

/** Shuffle · previous · play/pause · next · repeat. */
@customElement('so-transport')
export class Transport extends StoreElement {
  @property({ attribute: false }) group!: RoomGroup;
  @property({ type: Boolean }) modes = false;
  @property({ type: Boolean }) large = false;

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
      }
      .skip {
        width: 36px;
        height: 36px;
      }
      .main {
        width: 46px;
        height: 46px;
        background: rgba(255, 255, 255, 0.2);
      }
      .mode {
        width: 30px;
        height: 30px;
        color: rgba(255, 255, 255, 0.75);
      }
      .mode.active {
        color: var(--so-accent);
      }
      :host([large]) {
        gap: 16px;
      }
      :host([large]) .skip {
        width: 46px;
        height: 46px;
      }
      :host([large]) .main {
        width: 64px;
        height: 64px;
      }
    `,
  ];

  render() {
    const g = this.group;
    const s = this.store;
    const playing = isPlaying(g);
    const queue = g.source === 'queue';
    return html`
      ${this.modes
        ? html`<button class="round mode ${g.shuffle ? 'active' : ''}" ?disabled=${!queue} title="Shuffle" aria-pressed=${g.shuffle} @click=${() => s.toggleShuffle(g)}>
            ${icon(I.shuffle, 17)}
          </button>`
        : nothing}
      <button class="round skip" ?disabled=${!(g.canSkip || g.canSeek)} title="Previous" @click=${() => s.previous(g)}>${icon(I.prev, this.large ? 24 : 20)}</button>
      <button class="round main" title=${playing ? 'Pause' : 'Play'} @click=${() => s.togglePlayPause(g)}>
        ${icon(playing ? (isLive(g) && g.source !== 'queue' ? I.stop : I.pause) : I.play, this.large ? 32 : 26)}
      </button>
      <button class="round skip" ?disabled=${!g.canSkip} title="Next" @click=${() => s.next(g)}>${icon(I.next, this.large ? 24 : 20)}</button>
      ${this.modes
        ? html`<button
            class="round mode ${g.repeat !== 'off' ? 'active' : ''}"
            ?disabled=${!queue}
            title=${g.repeat === 'one' ? 'Repeat one' : g.repeat === 'all' ? 'Repeat all' : 'Repeat'}
            @click=${() => s.cycleRepeat(g)}
          >
            ${icon(g.repeat === 'one' ? I.repeatOne : I.repeat, 17)}
          </button>`
        : nothing}
    `;
  }
}

/** Re-renders twice a second while the group plays (for interpolated positions). */
abstract class Ticking extends StoreElement {
  @property({ attribute: false }) group!: RoomGroup;
  private timer?: number;
  connectedCallback() {
    super.connectedCallback();
    this.timer = window.setInterval(() => {
      if (this.group?.playback === 'playing') this.requestUpdate();
    }, 500);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this.timer);
  }
}

const livePill = (playing: boolean) => html`<span class="live ${playing ? 'on' : ''}">${icon(I.radio, 13)} LIVE</span>`;
const liveStyles = css`
  .live {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    padding: 2px 9px;
    border-radius: 999px;
    background: rgba(255, 69, 58, 0.3);
    border: 0.5px solid rgba(255, 120, 110, 0.3);
  }
  .live.on .icon {
    animation: pulse 1.6s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.45;
    }
  }
`;

/** elapsed · bar · remaining, or a LIVE pill for streams. */
@customElement('so-inline-scrubber')
export class InlineScrubber extends Ticking {
  @state() private drag: number | null = null;

  static styles = [
    shared,
    liveStyles,
    css`
      :host {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        height: 22px;
        font-size: 11px;
        color: var(--so-secondary);
        font-variant-numeric: tabular-nums;
      }
      .t {
        width: 44px;
        flex: none;
      }
      .l {
        text-align: right;
      }
      so-slider {
        flex: 1;
      }
    `,
  ];

  render() {
    const g = this.group;
    const d = g.track?.durationSecs ?? 0;
    if (!g.track) return nothing;
    if (isLive(g) || d <= 0) return livePill(isPlaying(g));
    const shown = this.drag ?? elapsed(g);
    return html`<span class="t l">${formatTime(shown)}</span>
      <so-slider
        label="Position"
        .value=${shown}
        .max=${d}
        ?disabled=${!g.canSeek}
        @input=${(e: CustomEvent) => (this.drag = e.detail)}
        @change=${(e: CustomEvent) => {
          this.store.seek(g, e.detail);
          this.drag = null;
        }}
      ></so-slider>
      <span class="t">-${formatTime(d - shown)}</span>`;
  }
}

/** Slim progress line for the compact player bar (times in the tooltip). */
@customElement('so-progress-line')
export class ProgressLine extends Ticking {
  static styles = [
    shared,
    css`
      :host {
        display: block;
        height: 14px;
      }
    `,
  ];
  render() {
    const g = this.group;
    const d = g.track?.durationSecs ?? 0;
    if (isLive(g) || d <= 0) return nothing;
    const e = elapsed(g);
    return html`<so-slider
      thin
      label="Position"
      title="${formatTime(e)} of ${formatTime(d)}"
      .value=${e}
      .max=${d}
      ?disabled=${!g.canSeek}
      @change=${(ev: CustomEvent) => this.store.seek(g, ev.detail)}
    ></so-slider>`;
  }
}

/** Full-width scrubber with times underneath (expanded Now Playing on phones). */
@customElement('so-scrubber')
export class Scrubber extends Ticking {
  @state() private drag: number | null = null;
  static styles = [
    shared,
    liveStyles,
    css`
      :host {
        display: block;
      }
      .times {
        display: flex;
        justify-content: space-between;
        font-size: 11px;
        color: var(--so-secondary);
        font-variant-numeric: tabular-nums;
      }
      .center {
        display: flex;
        justify-content: center;
        padding: 8px 0;
      }
    `,
  ];
  render() {
    const g = this.group;
    const d = g.track?.durationSecs ?? 0;
    if (!g.track) return nothing;
    if (isLive(g) || d <= 0) return html`<div class="center">${livePill(isPlaying(g))}</div>`;
    const shown = this.drag ?? elapsed(g);
    return html`<so-slider
        label="Position"
        .value=${shown}
        .max=${d}
        ?disabled=${!g.canSeek}
        @input=${(e: CustomEvent) => (this.drag = e.detail)}
        @change=${(e: CustomEvent) => {
          this.store.seek(g, e.detail);
          this.drag = null;
        }}
      ></so-slider>
      <div class="times"><span>${formatTime(shown)}</span><span>-${formatTime(d - shown)}</span></div>`;
  }
}

/**
 * Mute button + group volume slider + readout. Clicking the bar (without dragging) opens every
 * room's volume and sound settings.
 */
@customElement('so-group-volume')
export class GroupVolume extends StoreElement {
  @property({ attribute: false }) group!: RoomGroup;
  @state() private drag: number | null = null;

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }
      .mute {
        width: 26px;
        height: 26px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        flex: none;
      }
      .mute:hover {
        background: var(--so-fill);
      }
      so-slider {
        flex: 1;
        min-width: 60px;
      }
      .num {
        width: 26px;
        text-align: right;
        font-size: 13px;
        color: var(--so-secondary);
        font-variant-numeric: tabular-nums;
        flex: none;
      }
    `,
  ];

  render() {
    const g = this.group;
    const v = this.drag ?? g.volume;
    return html`<button class="mute" title=${g.muted ? 'Unmute' : 'Mute'} @click=${() => this.store.toggleGroupMute(g)}>
        ${icon(volumeIcon(v, g.muted), 19)}
      </button>
      <so-slider
        label="Volume"
        title="Drag to change the volume · click for each room"
        tap-action
        .value=${g.volume}
        ?muted=${g.muted}
        @input=${(e: CustomEvent) => {
          this.drag = e.detail;
          this.store.setGroupVolume(g, e.detail);
        }}
        @change=${(e: CustomEvent) => {
          this.store.setGroupVolume(g, e.detail);
          this.drag = null;
        }}
        @tap=${(e: Event) => this.openPopover({ kind: 'volumes' }, e.currentTarget as Element)}
      ></so-slider>
      <span class="num">${Math.round(v)}</span>`;
  }
}
