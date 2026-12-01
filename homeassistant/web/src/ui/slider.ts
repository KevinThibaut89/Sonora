import { LitElement, css, html } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

/**
 * A capsule slider in the macOS 26 style: thin at rest, swelling while dragged.
 * Fires `input` (detail = value) while dragging and `change` when released. With `tap-action`,
 * a click without dragging fires `tap` instead of jumping the value.
 * Incoming `value` updates are ignored while the user drags.
 */
@customElement('so-slider')
export class Slider extends LitElement {
  @property({ type: Number }) value = 0;
  @property({ type: Number }) min = 0;
  @property({ type: Number }) max = 100;
  @property({ type: Number }) step = 1;
  @property({ type: Boolean, reflect: true }) disabled = false;
  @property({ type: Boolean, reflect: true }) muted = false;
  /** Fill from the middle (for -10…+10 EQ values). */
  @property({ type: Boolean }) bipolar = false;
  @property({ type: Boolean, attribute: 'tap-action' }) tapAction = false;
  @property() label = '';
  /** Thinner track (progress line). */
  @property({ type: Boolean, reflect: true }) thin = false;

  @state() private dragging = false;
  @state() private local = 0;
  private startX = 0;
  private moved = false;
  private pointerId: number | null = null;

  static styles = css`
    :host {
      display: block;
      height: 22px;
      position: relative;
      touch-action: none;
      cursor: pointer;
      --tint: rgba(255, 255, 255, 0.92);
      --h: 7px;
    }
    :host([thin]) {
      --h: 4px;
      height: 14px;
    }
    :host(:hover) {
      --h: 9px;
    }
    :host([thin]:hover) {
      --h: 6px;
    }
    :host([dragging]) {
      --h: 12px;
    }
    :host([thin][dragging]) {
      --h: 8px;
    }
    :host([disabled]) {
      cursor: default;
      opacity: 0.4;
      pointer-events: none;
    }
    .track {
      position: absolute;
      left: 0;
      right: 0;
      top: 50%;
      height: var(--h);
      transform: translateY(-50%);
      border-radius: 999px;
      background: color-mix(in srgb, var(--tint) 17%, transparent);
      transition: height 0.22s cubic-bezier(0.3, 1.5, 0.6, 1);
      overflow: hidden;
    }
    .fill {
      position: absolute;
      top: 0;
      bottom: 0;
      border-radius: 999px;
      background: var(--tint);
      opacity: 0.85;
      min-width: var(--h);
    }
    :host([dragging]) .fill {
      opacity: 1;
    }
    :host([muted]) .fill {
      opacity: 0.4;
    }
    .center {
      position: absolute;
      left: 50%;
      top: 0;
      bottom: 0;
      width: 1px;
      background: rgba(255, 255, 255, 0.35);
    }
    :host(:focus-visible) {
      outline: none;
    }
    :host(:focus-visible) .track {
      box-shadow: 0 0 0 2px var(--so-accent, #0a84ff);
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    this.setAttribute('role', 'slider');
    this.addEventListener('pointerdown', this.onDown);
    this.addEventListener('keydown', this.onKey);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('pointerdown', this.onDown);
    this.removeEventListener('keydown', this.onKey);
  }

  private get shown() {
    return this.dragging ? this.local : this.value;
  }

  private valueAt(clientX: number) {
    const r = this.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / Math.max(1, r.width)));
    const raw = this.min + f * (this.max - this.min);
    return Math.round(raw / this.step) * this.step;
  }

  private onDown = (e: PointerEvent) => {
    if (this.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.pointerId = e.pointerId;
    this.setPointerCapture(e.pointerId);
    this.startX = e.clientX;
    this.moved = false;
    this.local = this.value;
    if (!this.tapAction) this.begin(e.clientX);
    this.addEventListener('pointermove', this.onMove);
    this.addEventListener('pointerup', this.onUp);
    this.addEventListener('pointercancel', this.onUp);
    e.preventDefault();
  };

  private begin(x: number) {
    this.dragging = true;
    this.toggleAttribute('dragging', true);
    this.update1(this.valueAt(x));
  }

  private update1(v: number) {
    if (v === this.local && this.dragging) return;
    this.local = v;
    this.dispatchEvent(new CustomEvent('input', { detail: v }));
  }

  private onMove = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    if (!this.dragging) {
      if (Math.abs(e.clientX - this.startX) < 4) return;
      this.moved = true;
      this.begin(e.clientX);
      return;
    }
    this.moved = true;
    this.update1(this.valueAt(e.clientX));
  };

  private onUp = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    this.removeEventListener('pointermove', this.onMove);
    this.removeEventListener('pointerup', this.onUp);
    this.removeEventListener('pointercancel', this.onUp);
    this.pointerId = null;
    if (this.tapAction && !this.dragging && !this.moved) {
      this.dispatchEvent(new CustomEvent('tap'));
      return;
    }
    const v = this.local;
    this.dragging = false;
    this.toggleAttribute('dragging', false);
    this.value = v;
    this.dispatchEvent(new CustomEvent('change', { detail: v }));
  };

  private onKey = (e: KeyboardEvent) => {
    const big = (this.max - this.min) / 10;
    let v = this.value;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v += this.step;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v -= this.step;
    else if (e.key === 'PageUp') v += big;
    else if (e.key === 'PageDown') v -= big;
    else if (e.key === 'Home') v = this.min;
    else if (e.key === 'End') v = this.max;
    else if ((e.key === 'Enter' || e.key === ' ') && this.tapAction) {
      e.preventDefault();
      this.dispatchEvent(new CustomEvent('tap'));
      return;
    } else return;
    e.preventDefault();
    v = Math.min(this.max, Math.max(this.min, v));
    this.value = v;
    this.dispatchEvent(new CustomEvent('input', { detail: v }));
    this.dispatchEvent(new CustomEvent('change', { detail: v }));
  };

  render() {
    const span = this.max - this.min || 1;
    const f = Math.min(1, Math.max(0, (this.shown - this.min) / span));
    this.setAttribute('aria-valuenow', String(Math.round(this.shown)));
    this.setAttribute('aria-valuemin', String(this.min));
    this.setAttribute('aria-valuemax', String(this.max));
    if (this.label) this.setAttribute('aria-label', this.label);
    let fill: string;
    if (this.bipolar) {
      const lo = Math.min(f, 0.5),
        hi = Math.max(f, 0.5);
      fill = `left:${lo * 100}%;width:${(hi - lo) * 100}%;min-width:0`;
    } else {
      fill = `left:0;width:${f * 100}%`;
    }
    return html`<div class="track">
      ${this.bipolar ? html`<div class="center"></div>` : ''}
      <div class="fill" style=${fill}></div>
    </div>`;
  }
}
