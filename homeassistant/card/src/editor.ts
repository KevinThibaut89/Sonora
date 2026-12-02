import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { HomeAssistant, SonoraCardConfig } from './ha-types';

const SCHEMA = [
  {
    name: 'entities',
    selector: { entity: { multiple: true, filter: { integration: 'sonos', domain: 'media_player' } } },
  },
  {
    name: 'default_entity',
    selector: { entity: { filter: { integration: 'sonos', domain: 'media_player' } } },
  },
  { name: 'height', selector: { number: { min: 420, max: 1600, step: 10, unit_of_measurement: 'px', mode: 'box' } } },
  {
    name: 'background',
    selector: {
      select: {
        mode: 'dropdown',
        options: [
          { value: 'artwork', label: 'Artwork' },
          { value: 'blurred', label: 'Blurred Artwork' },
          { value: 'midnight', label: 'Midnight' },
          { value: 'aurora', label: 'Aurora' },
          { value: 'ocean', label: 'Ocean' },
          { value: 'sunset', label: 'Sunset' },
          { value: 'forest', label: 'Forest' },
          { value: 'graphite', label: 'Graphite' },
          { value: 'black', label: 'Pure Black' },
        ],
      },
    },
  },
  { name: 'dim', selector: { number: { min: 0, max: 70, step: 5, unit_of_measurement: '%', mode: 'slider' } } },
  {
    name: 'glass',
    selector: {
      select: {
        mode: 'list',
        options: [
          { value: 'frosted', label: 'Frosted' },
          { value: 'clear', label: 'Clear' },
        ],
      },
    },
  },
  { name: 'accent', selector: { text: {} } },
];

const LABELS: Record<string, string> = {
  entities: 'Rooms (leave empty for every Sonos speaker)',
  default_entity: 'Room selected first',
  height: 'Card height',
  accent: 'Accent color (CSS, e.g. #0a84ff)',
  background: 'Background',
  dim: 'Dim background',
  glass: 'Glass',
};

/** Visual editor: uses HA's own <ha-form>, with plain inputs as a fallback. */
@customElement('sonora-card-editor')
export class SonoraCardEditor extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private config: SonoraCardConfig = { type: 'custom:sonora-card' };

  setConfig(config: SonoraCardConfig) {
    this.config = config;
  }

  static styles = css`
    .fallback {
      display: grid;
      gap: 12px;
    }
    label {
      display: grid;
      gap: 4px;
      font-size: 14px;
    }
    input {
      font: inherit;
      padding: 6px 8px;
    }
  `;

  private changed(config: SonoraCardConfig) {
    const clean: Record<string, unknown> = { ...config };
    for (const k of Object.keys(clean)) {
      const v = clean[k];
      if (v === '' || v == null || (Array.isArray(v) && v.length === 0)) delete clean[k];
    }
    clean.type = this.config.type ?? 'custom:sonora-card';
    this.config = clean as unknown as SonoraCardConfig;
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: this.config }, bubbles: true, composed: true }));
  }

  render() {
    if (!this.hass) return nothing;
    if (customElements.get('ha-form')) {
      return html`<ha-form
        .hass=${this.hass}
        .data=${this.config}
        .schema=${SCHEMA}
        .computeLabel=${(s: { name: string }) => LABELS[s.name] ?? s.name}
        @value-changed=${(e: CustomEvent) => this.changed(e.detail.value)}
      ></ha-form>`;
    }
    return html`<div class="fallback">
      <label
        >${LABELS.entities}
        <input
          .value=${(this.config.entities ?? []).join(', ')}
          @change=${(e: Event) =>
            this.changed({
              ...this.config,
              entities: (e.target as HTMLInputElement).value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            })}
      /></label>
      <label
        >${LABELS.height}
        <input type="number" .value=${String(this.config.height ?? '')} @change=${(e: Event) => this.changed({ ...this.config, height: Number((e.target as HTMLInputElement).value) || undefined })}
      /></label>
    </div>`;
  }
}
