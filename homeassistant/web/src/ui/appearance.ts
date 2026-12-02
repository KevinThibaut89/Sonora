import { LitElement, css, html } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { meshCss, type RGB } from './palette';
import { I, icon } from './icons';
import { shared } from './styles';
import './slider';

/** Backgrounds and glass looks — the same choices as the Mac and iOS apps. */
export type Backdrop = 'artwork' | 'blurred' | 'midnight' | 'aurora' | 'ocean' | 'sunset' | 'forest' | 'graphite' | 'black';
export type GlassStyle = 'frosted' | 'clear';

export interface Appearance {
  background: Backdrop;
  /** Extra darkening of the background, 0…0.7. */
  dim: number;
  glass: GlassStyle;
  /** CSS color; empty = the default blue. */
  accent: string;
}

export const DEFAULT_APPEARANCE: Appearance = { background: 'artwork', dim: 0.2, glass: 'frosted', accent: '' };

const hex = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export const BACKDROPS: { id: Backdrop; title: string; palette?: RGB[] }[] = [
  { id: 'artwork', title: 'Artwork' },
  { id: 'blurred', title: 'Blurred Artwork' },
  { id: 'midnight', title: 'Midnight', palette: ['#1B1A4A', '#2A1F63', '#3A2470', '#141B45', '#25205A', '#3B2A6E', '#0B0F2A', '#14163A', '#21194A'].map(hex) },
  { id: 'aurora', title: 'Aurora', palette: ['#0E3B43', '#16514F', '#2B3F6B', '#103A3A', '#1F6152', '#3B2D6B', '#081F26', '#0E2B33', '#1B1D44'].map(hex) },
  { id: 'ocean', title: 'Ocean', palette: ['#0B3558', '#0F4C75', '#1B5E8C', '#0A2E4D', '#12507A', '#1E6FA0', '#061C33', '#0A2944', '#0F3A5E'].map(hex) },
  { id: 'sunset', title: 'Sunset', palette: ['#5A1D4A', '#7A2648', '#8C3A3A', '#41184A', '#6A2252', '#8A4A3A', '#24102E', '#3A1438', '#4E1E36'].map(hex) },
  { id: 'forest', title: 'Forest', palette: ['#123A2A', '#1C4D33', '#2A5A3A', '#0F3226', '#1A4532', '#2F5E44', '#08201A', '#0E2A20', '#16362A'].map(hex) },
  { id: 'graphite', title: 'Graphite', palette: ['#2C2D33', '#34353C', '#3C3D45', '#25262C', '#2E2F36', '#383940', '#18191D', '#1F2025', '#26272D'].map(hex) },
  { id: 'black', title: 'Pure Black' },
];

export const ACCENTS: { name: string; hex: string }[] = [
  { name: 'Blue', hex: '#0A84FF' },
  { name: 'Indigo', hex: '#5E5CE6' },
  { name: 'Purple', hex: '#BF5AF2' },
  { name: 'Pink', hex: '#FF375F' },
  { name: 'Red', hex: '#FF453A' },
  { name: 'Mint', hex: '#63E6BE' },
  { name: 'Green', hex: '#30D158' },
  { name: 'Teal', hex: '#40C8E0' },
  { name: 'Graphite', hex: '#8E8E93' },
];

export const presetPalette = (b: Backdrop) => BACKDROPS.find((x) => x.id === b)?.palette;

export function normalizeAppearance(a: Partial<Appearance> | null | undefined, base: Appearance = DEFAULT_APPEARANCE): Appearance {
  const out = { ...base };
  if (!a) return out;
  if (a.background && BACKDROPS.some((b) => b.id === a.background)) out.background = a.background;
  if (typeof a.dim === 'number' && isFinite(a.dim)) out.dim = Math.max(0, Math.min(0.7, a.dim));
  if (a.glass === 'frosted' || a.glass === 'clear') out.glass = a.glass;
  if (typeof a.accent === 'string') out.accent = a.accent;
  return out;
}

/** CSS custom properties set on the app host for the glass style and accent (null = unset). */
export function appearanceVars(a: Appearance): Record<string, string | null> {
  const clear = a.glass === 'clear';
  return {
    '--sonora-accent': a.accent || null,
    '--sonora-glass': clear ? 'rgba(40, 40, 48, 0.16)' : null,
    '--sonora-glass-blur': clear ? 'blur(10px) saturate(150%)' : null,
    '--sonora-glass-strong': clear ? 'rgba(34, 34, 42, 0.55)' : null,
    '--sonora-pop': clear ? 'rgba(36, 36, 44, 0.62)' : null,
  };
}

/** Swatch preview for a backdrop (artwork styles use a sample palette). */
const SAMPLE: RGB[] = ['#5A2A4A', '#7A3348', '#9A4A3A', '#3A2A5A', '#6A3352', '#8A5A3A', '#1A1430', '#2A1A38', '#3E1E36'].map(hex);

function swatchCss(b: (typeof BACKDROPS)[number]): string {
  if (b.id === 'black') return '#000';
  return meshCss(b.palette ?? SAMPLE);
}

/** The Appearance popover: background, dim, glass and accent. */
@customElement('so-appearance')
export class AppearanceEditor extends LitElement {
  @property({ attribute: false }) value: Appearance = DEFAULT_APPEARANCE;

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 14px;
        padding: 16px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px 8px;
      }
      .bd {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        color: var(--so-secondary);
        min-width: 0;
      }
      .bd .sw {
        position: relative;
        width: 100%;
        aspect-ratio: 1.6;
        border-radius: 10px;
        overflow: hidden;
        box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.16);
        display: grid;
        place-items: center;
        color: rgba(255, 255, 255, 0.8);
        transition: box-shadow 0.15s;
      }
      .bd .sw.blur {
        filter: saturate(1.2);
      }
      .bd .sw.blur svg {
        filter: blur(0.6px);
      }
      .bd[aria-checked='true'] {
        color: var(--so-text);
      }
      .bd[aria-checked='true'] .sw {
        box-shadow:
          0 0 0 2px var(--so-accent),
          inset 0 0 0 0.5px rgba(255, 255, 255, 0.16);
      }
      .bd span {
        max-width: 100%;
      }
      .row {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .row > .label {
        font-size: 13px;
        flex: none;
        width: 52px;
      }
      .row so-slider {
        flex: 1;
      }
      .row .val {
        font-size: 12px;
        color: var(--so-secondary);
        width: 34px;
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .seg {
        flex: 1;
        display: grid;
        grid-template-columns: 1fr 1fr;
        padding: 2px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.08);
      }
      .seg button {
        height: 26px;
        border-radius: 7px;
        font-size: 13px;
        font-weight: 500;
        color: var(--so-secondary);
      }
      .seg button[aria-checked='true'] {
        background: rgba(255, 255, 255, 0.18);
        color: var(--so-text);
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
      }
      .accents {
        flex: 1;
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 6px;
        padding: 0 3px;
      }
      .dot {
        width: 22px;
        height: 22px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        color: white;
        box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.25);
        transition: transform 0.12s;
      }
      .dot:hover {
        transform: scale(1.1);
      }
      .dot[aria-checked='true'] {
        box-shadow:
          0 0 0 2px rgba(18, 18, 24, 0.9),
          0 0 0 3.5px currentColor;
      }
      .dot.custom {
        position: relative;
        overflow: hidden;
        background: conic-gradient(#ff453a, #ffd60a, #30d158, #40c8e0, #0a84ff, #bf5af2, #ff375f, #ff453a);
      }
      .dot.custom input {
        position: absolute;
        inset: -6px;
        opacity: 0;
        cursor: pointer;
      }
    `,
  ];

  private set(patch: Partial<Appearance>) {
    this.value = { ...this.value, ...patch };
    this.dispatchEvent(new CustomEvent<Appearance>('appearance-change', { detail: this.value, bubbles: true, composed: true }));
  }

  render() {
    const v = this.value;
    const acc = v.accent.toUpperCase();
    const isPreset = !acc || ACCENTS.some((a) => a.hex === acc);
    return html`
      <div class="section-label">Background</div>
      <div class="grid" role="radiogroup" aria-label="Background">
        ${BACKDROPS.map(
          (b) =>
            html`<button class="bd" role="radio" aria-checked=${v.background === b.id} title=${b.title} @click=${() => this.set({ background: b.id })}>
              <div class="sw ${b.id === 'blurred' ? 'blur' : ''}" style="background:${swatchCss(b)}">
                ${b.id === 'artwork' ? icon(I.note, 18) : b.id === 'blurred' ? icon(I.album, 18) : ''}
              </div>
              <span class="ellipsis">${b.title}</span>
            </button>`,
        )}
      </div>
      <div class="divider"></div>
      <div class="row">
        <span class="label">Dim</span>
        <so-slider
          min="0"
          max="70"
          .value=${Math.round(v.dim * 100)}
          label="Dim background"
          @input=${(e: CustomEvent<number>) => this.set({ dim: e.detail / 100 })}
        ></so-slider>
        <span class="val">${Math.round(v.dim * 100)}%</span>
      </div>
      <div class="row">
        <span class="label">Glass</span>
        <div class="seg" role="radiogroup" aria-label="Glass">
          <button role="radio" aria-checked=${v.glass === 'frosted'} @click=${() => this.set({ glass: 'frosted' })}>Frosted</button>
          <button role="radio" aria-checked=${v.glass === 'clear'} @click=${() => this.set({ glass: 'clear' })}>Clear</button>
        </div>
      </div>
      <div class="divider"></div>
      <div class="section-label">Accent Color</div>
      <div class="row">
        <div class="accents" role="radiogroup" aria-label="Accent color">
          ${ACCENTS.map(
            (a, i) =>
              html`<button
                class="dot"
                role="radio"
                title=${a.name}
                aria-checked=${i === 0 ? !acc || acc === a.hex : acc === a.hex}
                style="background:${a.hex};color:${a.hex}"
                @click=${() => this.set({ accent: i === 0 ? '' : a.hex })}
              ></button>`,
          )}
          <label class="dot custom" title="Custom color" aria-checked=${!isPreset} style=${isPreset ? '' : `color:${v.accent}`}>
            <input type="color" .value=${isPreset ? '#0a84ff' : v.accent} @input=${(e: Event) => this.set({ accent: (e.target as HTMLInputElement).value })} />
          </label>
        </div>
      </div>
      <button class="capsule" style="align-self:center" @click=${() => this.set({ ...DEFAULT_APPEARANCE })}>Reset to Default</button>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'so-appearance': AppearanceEditor;
  }
}
