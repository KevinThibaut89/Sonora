import { css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { DAY_FULL, DAY_SYMBOLS, alarmDays, formatTime, pad2, type Alarm } from '../model';
import { StoreElement } from './base';
import { I, icon } from './icons';
import { shared } from './styles';
import './slider';

type Tab = 'timer' | 'alarms';

/** One place for time-based things: a sleep timer for this room, and the system's alarms. */
@customElement('so-clock')
export class Clock extends StoreElement {
  @state() private tab: Tab = 'timer';
  @state() private editing: Alarm | null = null;
  @state() private sound = '__keep';
  private timer?: number;

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 16px;
      }
      .seg {
        display: grid;
        grid-template-columns: 1fr 1fr;
        padding: 2px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.08);
      }
      .seg button {
        height: 28px;
        border-radius: 7px;
        font-size: 13px;
        font-weight: 500;
        color: var(--so-secondary);
      }
      .seg button[aria-selected='true'] {
        background: rgba(255, 255, 255, 0.18);
        color: var(--so-text);
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
      }
      .remaining {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .big {
        font-size: 34px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        line-height: 1.1;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
      }
      .grid .capsule {
        justify-content: center;
        height: 34px;
      }
      .alarm {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 6px 4px;
        border-radius: 10px;
        cursor: pointer;
        text-align: left;
        width: 100%;
      }
      .alarm:hover {
        background: rgba(255, 255, 255, 0.05);
      }
      .alarm .t {
        font-size: 26px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .alarm .meta {
        flex: 1;
        min-width: 0;
      }
      .alarm.off .t {
        color: var(--so-secondary);
      }
      .wide-btn {
        justify-content: center;
        width: 100%;
        height: 34px;
      }
      .note {
        font-size: 13px;
        color: var(--so-secondary);
        line-height: 1.4;
      }
      /* editor */
      .form {
        display: flex;
        flex-direction: column;
        gap: 12px;
        font-size: 14px;
      }
      .field {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      input[type='time'],
      select {
        font: inherit;
        color: var(--so-text);
        background: rgba(255, 255, 255, 0.1);
        border: 0.5px solid var(--so-hairline);
        border-radius: 8px;
        padding: 5px 8px;
        color-scheme: dark;
        min-width: 0;
        max-width: 60%;
      }
      input[type='time'] {
        font-size: 22px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }
      .days {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      .day {
        width: 32px;
        height: 32px;
        font-size: 12px;
        font-weight: 700;
      }
      .day.active {
        background: color-mix(in srgb, var(--so-accent) 70%, transparent);
        color: white;
      }
      .vol {
        display: grid;
        grid-template-columns: auto 1fr 28px;
        gap: 10px;
        align-items: center;
      }
      .buttons {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .buttons .spacer {
        flex: 1;
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.tab = (this.store?.pref('clockTab') as Tab) ?? 'timer';
    if (this.tab === 'alarms' && !this.src.caps.alarms) this.tab = 'timer';
    this.store?.loadAlarms();
    // The remaining sleep time is reported at the moment it's read; count it down locally.
    this.timer = window.setInterval(() => this.requestUpdate(), 1000);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this.timer);
  }

  private setTab(t: Tab) {
    this.tab = t;
    this.editing = null;
    this.store.save('clockTab', t);
  }

  private timerView() {
    const g = this.store.selectedGroup!;
    const caps = this.src.caps;
    const r = this.store.sleepRemaining(g);
    const presets = [15, 30, 45, 60, 90, 120];
    const label = (m: number) => (m < 60 ? `${m} min` : m % 60 === 0 ? `${m / 60} h` : `${Math.floor(m / 60)} h ${m % 60}`);
    return html`
      ${r != null
        ? html`<div class="remaining">
            <div>
              <div class="caption secondary">${g.name} stops in</div>
              <div class="big">${formatTime(Math.max(0, r))}</div>
            </div>
            <button class="capsule destructive" @click=${() => this.store.setSleepTimer(g, 0)}>Turn Off</button>
          </div>`
        : html`<div class="note">Stop playing in ${g.name} after…</div>`}
      <div class="grid">${presets.map((m) => html`<button class="capsule" @click=${() => this.store.setSleepTimer(g, m)}>${label(m)}</button>`)}</div>
      ${!caps.sleepTimerRemaining
        ? html`<div class="remaining">
            <span class="note">The remaining time isn't reported here.</span>
            <button class="capsule destructive" @click=${() => this.store.setSleepTimer(g, 0)}>Turn Off</button>
          </div>`
        : nothing}
    `;
  }

  private newAlarm(): Alarm {
    const g = this.store.selectedGroup!;
    return {
      id: '',
      hour: 7,
      minute: 0,
      days: [1, 2, 3, 4, 5],
      once: false,
      enabled: true,
      roomId: g.coordinatorId,
      volume: 20,
      includeGroupedRooms: false,
      shuffle: false,
      durationMins: 60,
      sourceTitle: 'Sonos Chime',
      programUri: '',
      programMetadata: '',
    };
  }

  private alarmList() {
    const s = this.store;
    const caps = this.src.caps;
    return html`
      ${s.alarms.length === 0
        ? html`<div class="note">No alarms yet. Alarms live on your speakers, so they ring even when nothing else is running.</div>`
        : nothing}
      ${s.alarms.map(
        (a) => html`<div class="alarm ${a.enabled ? '' : 'off'}" role="button" tabindex="0" @click=${() => this.edit(a)} @keydown=${(e: KeyboardEvent) => e.key === 'Enter' && this.edit(a)}>
          <div class="meta">
            <div class="t">${pad2(a.hour)}:${pad2(a.minute)}</div>
            <div class="caption secondary ellipsis">${[alarmDays(a), s.player(a.roomId)?.name, a.sourceTitle].filter(Boolean).join(" · ")}</div>
          </div>
          <button
            class="switch"
            role="switch"
            aria-label="Enabled"
            aria-checked=${a.enabled}
            @click=${(e: Event) => {
              e.stopPropagation();
              s.saveAlarm({ ...a, enabled: !a.enabled });
            }}
          ></button>
        </div>`,
      )}
      ${caps.alarmCreate
        ? html`<button class="capsule wide-btn" @click=${() => this.edit(this.newAlarm())}>${icon(I.plus, 16)} New Alarm</button>`
        : nothing}
    `;
  }

  private edit(a: Alarm) {
    this.editing = { ...a, days: [...a.days] };
    this.sound = '__keep';
  }

  private editor(a: Alarm) {
    const s = this.store;
    const f = this.src.caps.alarmFields;
    const set = (patch: Partial<Alarm>) => (this.editing = { ...a, ...patch });
    const durations = [15, 30, 60, 90, 120, 180];
    if (!durations.includes(a.durationMins)) durations.push(a.durationMins);
    return html`<div class="form">
      <div class="field">
        <span>Time</span>
        <input
          type="time"
          .value=${`${pad2(a.hour)}:${pad2(a.minute)}`}
          @change=${(e: Event) => {
            const [h, m] = (e.target as HTMLInputElement).value.split(':').map(Number);
            if (!Number.isNaN(h)) set({ hour: h, minute: m || 0 });
          }}
        />
      </div>
      ${f.days
        ? html`<div class="days">
              ${DAY_SYMBOLS.map((sym, i) => {
                const on = !a.once && a.days.includes(i);
                return html`<button
                  class="round day ${on ? 'active' : ''}"
                  title=${DAY_FULL[i]}
                  aria-pressed=${on}
                  @click=${() => {
                    let days = on ? a.days.filter((d) => d !== i) : [...a.days, i];
                    set({ days, once: days.length === 0 });
                  }}
                >
                  ${sym}
                </button>`;
              })}
            </div>
            <div class="caption secondary" style="margin-top:-6px">${alarmDays(a)}</div>`
        : html`<div class="field"><span>Repeats</span><span class="secondary">${alarmDays(a)}</span></div>`}
      ${f.room
        ? html`<div class="field">
            <span>Room</span>
            <select @change=${(e: Event) => set({ roomId: (e.target as HTMLSelectElement).value })}>
              ${s.players.map((p) => html`<option value=${p.id} ?selected=${p.id === a.roomId}>${p.name}</option>`)}
            </select>
          </div>`
        : html`<div class="field"><span>Room</span><span class="secondary">${s.player(a.roomId)?.name ?? '—'}</span></div>`}
      ${f.sound
        ? html`<div class="field">
            <span>Sound</span>
            <select @change=${(e: Event) => (this.sound = (e.target as HTMLSelectElement).value)}>
              <option value="__keep" ?selected=${this.sound === '__keep'}>${a.sourceTitle}</option>
              ${a.sourceTitle !== 'Sonos Chime' ? html`<option value="">Sonos Chime</option>` : nothing}
              ${s.visibleFavorites.map((fv) => html`<option value=${fv.id} ?selected=${this.sound === fv.id}>${fv.title}</option>`)}
            </select>
          </div>`
        : a.sourceTitle ? html`<div class="field"><span>Sound</span><span class="secondary ellipsis">${a.sourceTitle}</span></div>` : nothing}
      ${f.volume
        ? html`<div class="vol">
            <span>Volume</span>
            <so-slider label="Alarm volume" .value=${a.volume} @input=${(e: CustomEvent) => set({ volume: e.detail })}></so-slider>
            <span class="secondary mono" style="text-align:right">${a.volume}</span>
          </div>`
        : nothing}
      ${f.duration
        ? html`<div class="field">
            <span>Play for</span>
            <select @change=${(e: Event) => set({ durationMins: Number((e.target as HTMLSelectElement).value) })}>
              ${durations
                .sort((x, y) => x - y)
                .map((m) => html`<option value=${m} ?selected=${m === a.durationMins}>${m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`}</option>`)}
            </select>
          </div>`
        : nothing}
      ${f.includeGroupedRooms
        ? html`<button class="row-toggle" role="switch" aria-checked=${a.includeGroupedRooms} @click=${() => set({ includeGroupedRooms: !a.includeGroupedRooms })}>
            <span>Include grouped rooms</span><span class="switch" aria-checked=${a.includeGroupedRooms}></span>
          </button>`
        : nothing}
      ${f.shuffle
        ? html`<button class="row-toggle" role="switch" aria-checked=${a.shuffle} @click=${() => set({ shuffle: !a.shuffle })}>
            <span>Shuffle</span><span class="switch" aria-checked=${a.shuffle}></span>
          </button>`
        : nothing}
      <div class="buttons">
        ${a.id && this.src.caps.alarmDelete
          ? html`<button
              class="capsule destructive"
              @click=${() => {
                s.deleteAlarm(a);
                this.editing = null;
              }}
            >
              ${icon(I.trash, 16)} Delete
            </button>`
          : nothing}
        <span class="spacer"></span>
        <button class="capsule" @click=${() => (this.editing = null)}>Cancel</button>
        <button
          class="capsule prominent"
          @click=${() => {
            s.saveAlarm(a, this.sound === '__keep' ? undefined : this.sound);
            this.editing = null;
          }}
        >
          Save
        </button>
      </div>
    </div>`;
  }

  render() {
    if (!this.store.selectedGroup) return nothing;
    const caps = this.src.caps;
    return html`
      ${caps.alarms
        ? html`<div class="seg" role="tablist">
            <button role="tab" aria-selected=${this.tab === 'timer'} @click=${() => this.setTab('timer')}>Sleep Timer</button>
            <button role="tab" aria-selected=${this.tab === 'alarms'} @click=${() => this.setTab('alarms')}>Alarms</button>
          </div>`
        : nothing}
      ${this.tab === 'timer' ? this.timerView() : this.editing ? this.editor(this.editing) : this.alarmList()}
    `;
  }
}
