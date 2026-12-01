import { css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { Player } from '../model';
import { StoreElement } from './base';
import { I, icon, roomIcon } from './icons';
import { shared } from './styles';
import './controls';
import './slider';

/** Every room in the group with its own volume and, one click away, its sound settings. */
@customElement('so-room-volumes')
export class RoomVolumes extends StoreElement {
  @property({ type: Boolean }) showGroupVolume = false;
  @state() private expanded: string | null = null;
  @state() private drags: Record<string, number> = {};

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px;
      }
      .card {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 12px;
        border-radius: 14px;
        background: rgba(255, 255, 255, 0.05);
      }
      .head {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 24px;
      }
      .head .name {
        flex: 1;
        font-size: 14px;
        font-weight: 500;
      }
      .ri {
        color: var(--so-secondary);
        display: grid;
      }
      .mini {
        width: 26px;
        height: 26px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        color: var(--so-text);
      }
      .mini:hover {
        background: var(--so-fill);
      }
      .mini.dim {
        color: var(--so-secondary);
      }
      .mini.on {
        color: var(--so-accent);
      }
      .num {
        font-size: 12px;
        color: var(--so-secondary);
        font-variant-numeric: tabular-nums;
        min-width: 20px;
        text-align: right;
      }
      .eq {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding-top: 6px;
        animation: drop 0.2s ease-out;
      }
      @keyframes drop {
        from {
          opacity: 0;
          transform: translateY(-4px);
        }
      }
      .eqrow {
        display: grid;
        grid-template-columns: 56px 1fr 28px;
        align-items: center;
        gap: 8px;
        font-size: 14px;
      }
      .tv {
        margin-top: 6px;
        align-self: flex-start;
      }
      so-group-volume {
        padding: 0 2px;
      }
    `,
  ];

  private eqPanel(p: Player) {
    const s = this.store;
    const bass = this.drags[`${p.id}:bass`] ?? p.bass;
    const treble = this.drags[`${p.id}:treble`] ?? p.treble;
    const slider = (key: 'bass' | 'treble', label: string, value: number) => html`<div class="eqrow">
      <span>${label}</span>
      <so-slider
        bipolar
        label=${label}
        min="-10"
        max="10"
        .value=${value}
        @input=${(e: CustomEvent) => (this.drags = { ...this.drags, [`${p.id}:${key}`]: e.detail })}
        @change=${(e: CustomEvent) => {
          s.setEq(p, key === 'bass' ? { bass: e.detail } : { treble: e.detail });
          const d = { ...this.drags };
          delete d[`${p.id}:${key}`];
          this.drags = d;
        }}
      ></so-slider>
      <span class="num">${value > 0 ? `+${value}` : value}</span>
    </div>`;
    const toggle = (label: string, on: boolean, set: (v: boolean) => void) =>
      html`<button class="row-toggle" role="switch" aria-checked=${on} @click=${() => set(!on)}>
        <span>${label}</span><span class="switch" aria-checked=${on}></span>
      </button>`;
    return html`<div class="eq">
      ${p.hasBass === false ? nothing : slider('bass', 'Bass', bass)} ${p.hasTreble === false ? nothing : slider('treble', 'Treble', treble)}
      ${p.hasLoudness === false ? nothing : toggle('Loudness', p.loudness, (v) => s.setEq(p, { loudness: v }))}
      ${p.nightMode != null ? toggle('Night Sound', p.nightMode, (v) => s.setEq(p, { nightMode: v })) : nothing}
      ${p.speechEnhancement != null ? toggle('Speech Enhancement', p.speechEnhancement, (v) => s.setEq(p, { speechEnhancement: v })) : nothing}
      ${p.hasTvInput && this.src.caps.tv
        ? html`<button class="capsule tv" @click=${() => s.playTv(p)}>${icon(I.tv, 16)} Switch to TV</button>`
        : nothing}
    </div>`;
  }

  render() {
    const g = this.store.selectedGroup;
    if (!g) return nothing;
    const members = this.store.members(g);
    return html`
      <div class="headline">${members.length > 1 ? 'Room Volumes' : g.name}</div>
      ${this.showGroupVolume && members.length > 1 ? html`<so-group-volume .store=${this.store} .group=${g}></so-group-volume>` : nothing}
      ${members.map((p) => {
        const v = this.drags[p.id] ?? p.volume;
        const open = this.expanded === p.id;
        return html`<div class="card">
          <div class="head">
            <span class="ri">${icon(roomIcon(p), 18)}</span>
            <span class="name ellipsis">${p.name}</span>
            <span class="num">${Math.round(v)}</span>
            <button class="mini ${p.muted ? 'dim' : ''}" title=${p.muted ? `Unmute ${p.name}` : `Mute ${p.name}`} @click=${() => this.store.setPlayerMute(p, !p.muted)}>
              ${icon(p.muted ? I.volOff : I.volHigh, 17)}
            </button>
            <button
              class="mini ${open ? 'on' : 'dim'}"
              title="Sound settings for ${p.name}"
              aria-expanded=${open}
              @click=${() => (this.expanded = open ? null : p.id)}
            >
              ${icon(I.tune, 17)}
            </button>
          </div>
          <so-slider
            label="${p.name} volume"
            .value=${p.volume}
            ?muted=${p.muted}
            @input=${(e: CustomEvent) => {
              this.drags = { ...this.drags, [p.id]: e.detail };
              this.store.setPlayerVolume(p, e.detail);
            }}
            @change=${(e: CustomEvent) => {
              this.store.setPlayerVolume(p, e.detail);
              const d = { ...this.drags };
              delete d[p.id];
              this.drags = d;
            }}
          ></so-slider>
          ${open ? this.eqPanel(p) : nothing}
        </div>`;
      })}
    `;
  }
}
