// The parts of Home Assistant's frontend `hass` object this card uses.

export interface HassEntityState {
  entity_id: string;
  state: string;
  attributes: Record<string, any>;
  last_changed: string;
  last_updated: string;
}

export interface HassEntityRegistryEntry {
  entity_id: string;
  device_id?: string | null;
  platform?: string;
  translation_key?: string | null;
  entity_category?: string | null;
  hidden?: boolean;
}

export interface HassDevice {
  id: string;
  name?: string | null;
  name_by_user?: string | null;
  model?: string | null;
  manufacturer?: string | null;
}

export interface HomeAssistant {
  states: Record<string, HassEntityState>;
  entities?: Record<string, HassEntityRegistryEntry>;
  devices?: Record<string, HassDevice>;
  callService(
    domain: string,
    service: string,
    data?: Record<string, unknown>,
    target?: { entity_id?: string | string[] },
    notifyOnError?: boolean,
    returnResponse?: boolean,
  ): Promise<unknown>;
  callWS<T>(msg: Record<string, unknown>): Promise<T>;
  hassUrl?(path?: string): string;
}

export interface BrowseMediaNode {
  title: string;
  media_class?: string;
  media_content_type: string;
  media_content_id: string;
  can_play: boolean;
  can_expand: boolean;
  thumbnail?: string | null;
  children?: BrowseMediaNode[];
}

export interface SonoraCardConfig {
  type: string;
  /** Limit to these Sonos media players (default: every entity of the `sonos` integration). */
  entities?: string[];
  /** Room selected the first time (a media_player entity id). */
  default_entity?: string;
  /** Card height in px (default 640); ignored in panel views, which fill the screen. */
  height?: number;
  /** Accent color (CSS), default the macOS blue. */
  accent?: string;
  /** Default background: artwork, blurred, midnight, aurora, ocean, sunset, forest, graphite or black. */
  background?: string;
  /** Default background dimming in percent (0–70, default 20). */
  dim?: number;
  /** Default glass style: frosted or clear. */
  glass?: string;
}
