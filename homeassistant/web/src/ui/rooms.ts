import { css, html, nothing, type PropertyValues } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { groupSubtitle, isPlaying, type Player, type RoomGroup } from '../model';
import { StoreElement } from './base';
import { I, icon, roomIcon, sourceIcon } from './icons';
import { shared } from './styles';
import './artwork';

/**
 * The Rooms popup: what the selected group plays, and every speaker with a checkbox — ticked ones
 * play this group's music. Changes apply immediately. Rooms elsewhere get a "Switch" capsule.
 */
@customElement('so-rooms')
export class Rooms extends StoreElement {
  /** Checkbox states awaiting confirmation from the speakers. */
  @state() private pending: Record<string, boolean> = {};
  private lastMembers = '';

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 14px;
      }
      .current {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        border-radius: 14px;
        background: color-mix(in srgb, var(--so-accent) 16%, transparent);
      }
      .current so-artwork {
        width: 44px;
      }
      .current .meta {
        min-width: 0;
        flex: 1;
      }
      .list {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .row {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 5px 6px;
        border-radius: 9px;
        min-height: 38px;
      }
      .row:hover {
        background: rgba(255, 255, 255, 0.06);
      }
      label {
        display: flex;
        align-items: center;
        gap: 10px;
        flex: 1;
        min-width: 0;
        cursor: pointer;
      }
      label.disabled {
        cursor: default;
      }
      .check {
        width: 20px;
        height: 20px;
        border-radius: 6px;
        border: 1.5px solid rgba(255, 255, 255, 0.35);
        display: grid;
        place-items: center;
        flex: none;
        transition:
          background 0.15s,
          border-color 0.15s;
      }
      .check.on {
        background: var(--so-accent);
        border-color: var(--so-accent);
        color: white;
      }
      .check.pending {
        opacity: 0.6;
      }
      input {
        position: absolute;
        opacity: 0;
        pointer-events: none;
      }
      .ri {
        color: var(--so-secondary);
        width: 20px;
        display: grid;
        place-items: center;
        flex: none;
      }
      .name {
        font-size: 14px;
      }
      .names {
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .switch-btn {
        height: 26px;
        padding: 0 11px;
        font-size: 12px;
      }
      .offline {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 4px 6px;
        font-size: 14px;
        color: var(--so-secondary);
      }
      .actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .actions .spacer {
        flex: 1;
      }
      .actions .capsule {
        height: 28px;
        font-size: 12.5px;
      }
    `,
  ];

  protected willUpdate(_c: PropertyValues<this>) {
    const key = this.store.groups.map((g) => g.memberIds.join(',')).join('|');
    if (key !== this.lastMembers) {
      this.lastMembers = key;
      this.pending = {};
    }
  }

  private toggle(p: Player, g: RoomGroup, on: boolean) {
    this.pending = { ...this.pending, [p.id]: on };
    if (on) this.store.join(p.id, g);
    else this.store.remove(p, g);
  }

  private row(p: Player, g: RoomGroup) {
    const actual = g.memberIds.includes(p.id);
    const elsewhere = actual ? undefined : this.store.groups.find((x) => x.memberIds.includes(p.id));
    const checked = this.pending[p.id] ?? actual;
    const locked = actual && g.memberIds.length === 1;
    return html`<div class="row">
      <label class=${locked ? 'disabled' : ''} title=${locked ? `${p.name} is the only room playing this` : ''}>
        <input type="checkbox" .checked=${checked} ?disabled=${locked} @change=${(e: Event) => this.toggle(p, g, (e.target as HTMLInputElement).checked)} />
        <span class="check ${checked ? 'on' : ''} ${p.id in this.pending ? 'pending' : ''}" style=${locked ? 'opacity:.5' : ''}>${checked ? icon(I.check, 14) : nothing}</span>
        <span class="ri">${icon(roomIcon(p), 18)}</span>
        <span class="names">
          <span class="name ellipsis">${p.name}</span>
          ${elsewhere && isPlaying(elsewhere) ? html`<span class="caption secondary ellipsis">${groupSubtitle(elsewhere)}</span>` : nothing}
        </span>
      </label>
      ${elsewhere
        ? html`<button
            class="capsule switch-btn"
            title="Control ${elsewhere.name} instead"
            @click=${() => {
              this.store.select(elsewhere);
              this.closePopover();
            }}
          >
            Switch
          </button>`
        : nothing}
    </div>`;
  }

  render() {
    const g = this.store.selectedGroup;
    if (!g) return nothing;
    const s = this.store;
    return html`
      <div class="current">
        <so-artwork .url=${this.src.artUrl(g.track?.artUrl)} .icon=${g.track ? sourceIcon(g.source) : roomIcon(s.coordinator(g))} radius="9"></so-artwork>
        <div class="meta">
          <div class="headline ellipsis">${g.name}</div>
          <div class="secondary ellipsis" style="font-size:13px">${groupSubtitle(g)}</div>
        </div>
      </div>
      <div class="section-label">Play in</div>
      <div class="list">
        ${s.players.map((p) => this.row(p, g))}
        ${s.household.offline.map(
          (p) => html`<div class="offline"><span class="ri tertiary">${icon(I.offline, 18)}</span>${p.name}<span class="caption tertiary">Not responding</span></div>`,
        )}
      </div>
      <div class="divider"></div>
      <div class="actions">
        <button class="capsule" ?disabled=${g.memberIds.length === s.players.length} @click=${() => s.groupAll(g)}>Select All</button>
        <button class="capsule" ?disabled=${g.memberIds.length < 2} @click=${() => s.ungroupAll(g)}>Ungroup</button>
        <span class="spacer"></span>
        <button class="capsule" ?disabled=${!s.isAnythingPlaying} @click=${() => s.pauseAll()}>Pause All</button>
      </div>
    `;
  }
}
