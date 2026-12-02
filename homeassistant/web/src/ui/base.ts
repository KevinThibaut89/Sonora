import { LitElement } from 'lit';
import { property } from 'lit/decorators.js';
import type { LibraryItem, MediaItem } from '../model';
import { SonoraStore, StoreController } from '../store';
import { shared } from './styles';

export type PopoverRequest =
  | { kind: 'rooms' }
  | { kind: 'volumes'; showGroupVolume?: boolean }
  | { kind: 'clock' }
  | { kind: 'queue' }
  | { kind: 'appearance' }
  | { kind: 'item'; item: LibraryItem }
  | { kind: 'media'; item: MediaItem }
  /** A Sonos playlist's tracks. */
  | { kind: 'playlist'; item: LibraryItem }
  /** A name field; `run` gets the trimmed name. */
  | { kind: 'prompt'; heading: string; placeholder?: string; value?: string; confirmLabel: string; run: (name: string) => void }
  /** A short menu of actions (e.g. New Playlist on Sonos or a service). */
  | { kind: 'actions'; heading: string; actions: MenuAction[] }
  /** A destructive confirmation. */
  | { kind: 'confirm'; heading: string; message?: string; confirmLabel: string; run: () => void };

export interface MenuAction {
  label: string;
  icon: string;
  run: () => void;
}

export interface PopoverEventDetail {
  request: PopoverRequest;
  anchor: Element;
}

/** Base for every Sonora element: shared styles + re-render on store changes. */
export class StoreElement extends LitElement {
  @property({ attribute: false }) store!: SonoraStore;

  static styles = [shared];

  constructor() {
    super();
    new StoreController(this, () => this.store);
  }

  /** Asks the app shell to show a popover anchored to `anchor` (a sheet on phones). */
  openPopover(request: PopoverRequest, anchor: Element) {
    this.dispatchEvent(
      new CustomEvent<PopoverEventDetail>('so-popover', { detail: { request, anchor }, bubbles: true, composed: true }),
    );
  }

  closePopover() {
    this.dispatchEvent(new CustomEvent('so-popover-close', { bubbles: true, composed: true }));
  }

  get src() {
    return this.store.source;
  }
}
