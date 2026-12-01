import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { I } from './icons';

/** HSB (0…1) → CSS rgb(). */
export function hsb(h: number, s: number, v: number): string {
  const f = (n: number) => {
    const k = (n + h * 6) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return `rgb(${Math.round(f(5) * 255)} ${Math.round(f(3) * 255)} ${Math.round(f(1) * 255)})`;
}

/** Stable hue for a piece of text (same hash as the Mac app). */
export function seedHue(seed: string): number {
  let acc = 7;
  for (const ch of seed) acc = (Math.imul(acc, 31) + (ch.codePointAt(0) ?? 0)) >>> 0;
  return (acc % 360) / 360;
}

export function seedGradient(seed: string): string {
  const h = seedHue(seed);
  return `linear-gradient(135deg, ${hsb(h, 0.55, 0.62)}, ${hsb((h + 0.09) % 1, 0.7, 0.32)})`;
}

/** Album art with a soft placeholder (a colorful gradient when `seed` is set); fades in on load. */
@customElement('so-artwork')
export class Artwork extends LitElement {
  @property() url?: string;
  /** Text used to derive a colorful placeholder when there's no art. */
  @property() seed?: string;
  @property() icon: string = I.note;
  @property({ type: Number }) radius = 12;
  @state() private loaded = false;
  @state() private failed = false;

  static styles = css`
    :host {
      display: block;
      position: relative;
      aspect-ratio: 1;
      flex: none;
    }
    .frame {
      position: absolute;
      inset: 0;
      overflow: hidden;
      border-radius: var(--r);
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0.05));
      display: grid;
      place-items: center;
      color: rgba(255, 255, 255, 0.55);
    }
    .frame.seeded {
      color: rgba(255, 255, 255, 0.92);
    }
    .frame::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.14);
      pointer-events: none;
    }
    .ph {
      width: 32%;
      height: 32%;
      fill: currentColor;
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0;
      transition: opacity 0.35s ease;
    }
    img.on {
      opacity: 1;
    }
  `;

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('url')) {
      this.loaded = false;
      this.failed = false;
    }
  }

  render() {
    const showImg = this.url && !this.failed;
    const bg = this.seed && !this.loaded ? `background:${seedGradient(this.seed)}` : '';
    return html`<div class="frame ${this.seed ? 'seeded' : ''}" style="--r:${this.radius}px;${bg}">
      ${this.loaded ? nothing : html`<svg class="ph" viewBox="0 0 24 24"><path d=${this.icon}></path></svg>`}
      ${showImg
        ? html`<img
            src=${this.url!}
            alt=""
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            class=${this.loaded ? 'on' : ''}
            @load=${() => (this.loaded = true)}
            @error=${() => (this.failed = true)}
          />`
        : nothing}
    </div>`;
  }
}

