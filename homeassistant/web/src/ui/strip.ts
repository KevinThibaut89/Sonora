import { css, html, LitElement, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { I, icon } from './icons';
import { shared } from './styles';

/**
 * A horizontally scrolling row of tiles with a section heading. No visible scrollbar: ‹ › buttons
 * at the end of the heading appear only when there is more to see, and the row fades at the edge
 * that continues. Trackpad / touch / shift-wheel scrolling keep working.
 */
@customElement('so-strip')
export class Strip extends LitElement {
  @property() heading = '';
  /** Column width of each tile, in px. */
  @property({ type: Number }) tile = 140;
  @state() private canLeft = false;
  @state() private canRight = false;
  @query('.scroller') private scroller!: HTMLElement;
  private resize?: ResizeObserver;

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
      }
      .head {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 28px;
      }
      .head .headline {
        flex: 1;
        min-width: 0;
      }
      .nav {
        width: 28px;
        height: 28px;
        transition:
          opacity 0.2s,
          background 0.15s;
      }
      .nav[disabled] {
        opacity: 0.3;
        pointer-events: none;
      }
      .scroller {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: var(--tile, 140px);
        gap: 16px;
        overflow-x: auto;
        overscroll-behavior-x: contain;
        scroll-behavior: smooth;
        scroll-snap-type: x proximity;
        scrollbar-width: none;
        --fade-l: 0px;
        --fade-r: 0px;
        mask-image: linear-gradient(to right, transparent 0, #000 var(--fade-l), #000 calc(100% - var(--fade-r)), transparent 100%);
        -webkit-mask-image: linear-gradient(to right, transparent 0, #000 var(--fade-l), #000 calc(100% - var(--fade-r)), transparent 100%);
      }
      .scroller::-webkit-scrollbar {
        display: none;
      }
      .scroller.l {
        --fade-l: 36px;
      }
      .scroller.r {
        --fade-r: 48px;
      }
      ::slotted(*) {
        scroll-snap-align: start;
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.resize = new ResizeObserver(() => this.measure());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.resize?.disconnect();
  }

  firstUpdated() {
    this.resize?.observe(this.scroller);
    this.measure();
  }

  private measure() {
    const el = this.scroller;
    if (!el) return;
    this.canLeft = el.scrollLeft > 2;
    this.canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
  }

  private page(dir: 1 | -1) {
    const el = this.scroller;
    el.scrollBy({ left: dir * Math.max(el.clientWidth - this.tile, this.tile) });
  }

  render() {
    const scrollable = this.canLeft || this.canRight;
    return html`
      ${this.heading || scrollable
        ? html`<div class="head">
            <div class="headline ellipsis">${this.heading}</div>
            ${scrollable
              ? html`<button class="round nav" title="Back" aria-label="Scroll back" ?disabled=${!this.canLeft} @click=${() => this.page(-1)}>${icon(I.left, 18)}</button>
                  <button class="round nav" title="More" aria-label="Scroll forward" ?disabled=${!this.canRight} @click=${() => this.page(1)}>${icon(I.right, 18)}</button>`
              : nothing}
          </div>`
        : nothing}
      <div
        class="scroller ${this.canLeft ? 'l' : ''} ${this.canRight ? 'r' : ''}"
        style="--tile:${this.tile}px"
        @scroll=${() => this.measure()}
      >
        <slot @slotchange=${() => requestAnimationFrame(() => this.measure())}></slot>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'so-strip': Strip;
  }
}
