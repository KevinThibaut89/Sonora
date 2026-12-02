import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '@sonora/web';
import { HassSource } from './hass-source';
import type { HomeAssistant, SonoraCardConfig } from './ha-types';
import './editor';

const VERSION = '0.1.0';

/**
 * `custom:sonora-card` — the Sonora controller as a Lovelace card, driven by Home Assistant's
 * built-in Sonos integration (no add-on needed).
 */
@customElement('sonora-card')
export class SonoraCard extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  /** Set by HA in panel views: fill the screen. */
  @property({ type: Boolean }) isPanel = false;
  /** Set by HA's sections view / card editor preview. */
  @property({ type: Boolean }) preview = false;
  @state() private config?: SonoraCardConfig;
  @state() private source?: HassSource;

  static getConfigElement() {
    return document.createElement('sonora-card-editor');
  }

  static getStubConfig(): Partial<SonoraCardConfig> {
    return {};
  }

  setConfig(config: SonoraCardConfig) {
    if (!config || typeof config !== 'object') throw new Error('Invalid configuration');
    if (config.entities && !Array.isArray(config.entities)) throw new Error('`entities` must be a list of media_player entity ids');
    const prev = this.config;
    this.config = config;
    if (prev && JSON.stringify(prev.entities ?? []) !== JSON.stringify(config.entities ?? [])) {
      this.source?.dispose();
      this.source = undefined;
    }
  }

  getCardSize() {
    return Math.ceil((this.config?.height ?? 640) / 50);
  }

  /** Sections view sizing: full width, generous height. */
  getGridOptions() {
    return { columns: 'full', rows: Math.ceil((this.config?.height ?? 640) / 56), min_columns: 6, min_rows: 8 };
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (!this.hass || !this.config) return;
    if (!this.source) {
      this.source = new HassSource(this.config.entities);
    }
    if (changed.has('hass') || (changed as Map<string, unknown>).has('config')) this.source.update(this.hass);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
  }

  static styles = css`
    :host {
      display: block;
    }
    ha-card,
    .card {
      overflow: hidden;
      border-radius: var(--ha-card-border-radius, 12px);
      background: #121218;
      height: var(--sonora-height);
      border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, transparent));
      box-sizing: border-box;
    }
    :host([is-panel]) ha-card,
    :host([is-panel]) .card {
      height: calc(100vh - var(--header-height, 56px));
      height: calc(100dvh - var(--header-height, 56px));
      border-radius: 0;
      border: none;
    }
    sonora-app {
      height: 100%;
      min-height: 0;
    }
    .msg {
      padding: 16px;
      color: var(--primary-text-color);
    }
  `;

  protected updated(changed: PropertyValues<this>) {
    if (changed.has('isPanel')) this.toggleAttribute('is-panel', this.isPanel);
  }

  /** Card options become the starting look; the Appearance button (palette) overrides them per browser. */
  private appearanceDefaults() {
    const c = this.config!;
    const key = JSON.stringify([c.background, c.dim, c.glass, c.accent]);
    if (key !== this.lookKey) {
      this.lookKey = key;
      this.look = {
        background: c.background as any,
        dim: typeof c.dim === 'number' ? c.dim / 100 : undefined,
        glass: c.glass as any,
        accent: c.accent,
      };
    }
    return this.look;
  }
  private lookKey?: string;
  private look?: Record<string, unknown>;

  render() {
    if (!this.config) return nothing;
    const height = this.config.height ?? 640;
    const style = `--sonora-height:${height}px;${this.config.accent ? `--sonora-accent:${this.config.accent};` : ''}`;
    const inner = this.source
      ? html`<sonora-app
          .source=${this.source}
          storage-key=${`sonora.card.${(this.config.entities ?? []).join(',') || 'all'}`}
          default-player=${this.config.default_entity ?? ''}
          .appearanceDefaults=${this.appearanceDefaults()}
        ></sonora-app>`
      : html`<div class="msg">Waiting for Home Assistant…</div>`;
    // ha-card exists inside Home Assistant; the dev harness falls back to a div.
    return customElements.get('ha-card')
      ? html`<ha-card style=${style}>${inner}</ha-card>`
      : html`<div class="card" style=${style}>${inner}</div>`;
  }
}

declare global {
  interface Window {
    customCards?: { type: string; name: string; description: string; preview?: boolean; documentationURL?: string }[];
  }
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'sonora-card')) {
  window.customCards.push({
    type: 'sonora-card',
    name: 'Sonora',
    description: 'A complete Sonos controller: rooms & grouping, volumes & EQ, favorites, queue, sleep timer and alarms.',
    preview: true,
  });
}

console.info(`%c SONORA-CARD %c ${VERSION} `, 'color:white;background:#5e5ce6;font-weight:700;border-radius:4px 0 0 4px', 'color:#5e5ce6;background:#1c1c22;border-radius:0 4px 4px 0');
