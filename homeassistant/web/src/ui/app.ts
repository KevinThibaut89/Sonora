import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import { LIBRARY_PAGES, PAGE_TITLES, SonoraStore, StoreController, isLibraryPage, type LibraryPage } from '../store';
import type { SonosSource } from '../source';
import type { PopoverEventDetail, PopoverRequest } from './base';
import { I, icon } from './icons';
import { FALLBACK, meshCss, paletteFor, type RGB } from './palette';
import { shared } from './styles';
import { DEFAULT_APPEARANCE, appearanceVars, normalizeAppearance, presetPalette, type Appearance } from './appearance';
import './player-bar';
import './rooms';
import './volumes';
import './clock';
import './library';
import './queue';
import './now-playing';
import './search';
import './appearance';
import './editing';
import { PAGE_ICONS } from './library-pages';

const WIDTHS: Record<PopoverRequest['kind'], number> = {
  rooms: 360,
  volumes: 340,
  clock: 340,
  queue: 380,
  appearance: 320,
  item: 250,
  media: 250,
  playlist: 400,
  prompt: 290,
  confirm: 290,
  actions: 250,
};

/** Small menus stay anchored popovers on phones; everything else becomes a sheet. */
const SMALL = new Set<PopoverRequest['kind']>(['item', 'media', 'prompt', 'confirm', 'actions']);

/** From this width the library pages get a sidebar; below it, a row of page buttons under the search field. */
const SIDEBAR_MIN_WIDTH = 700;
const SIDEBAR_WIDTH = 196;
/** Below this width the page row shows icons only (plus the current page's name). */
const COMPACT_PAGES_WIDTH = 540;

/**
 * The whole Sonora UI for one household, sized to its container (a dashboard card, the add-on
 * panel, a phone). Give it a `source`; everything else is derived.
 */
@customElement('sonora-app')
export class SonoraApp extends LitElement {
  @property({ attribute: false }) source?: SonosSource;
  /** Namespaces remembered UI state (selected room, tabs) per card / panel. */
  @property({ attribute: 'storage-key' }) storageKey = 'sonora';
  /** Initially selected room (player id), when nothing was remembered yet. */
  @property({ attribute: 'default-player' }) defaultPlayer?: string;
  /** Space bar = play/pause, ⌘F / Ctrl+F = search (standalone panel only). */
  @property({ type: Boolean }) keyboard = false;
  /** Appearance used until the user picks their own in the Appearance popover (card config). */
  @property({ attribute: false }) appearanceDefaults?: Partial<Appearance>;

  @state() store?: SonoraStore;
  @state() private width = 1000;
  @state() private height = 700;
  @state() private pop: { request: PopoverRequest; anchor: Element } | null = null;
  @state() private expanded = false;
  @state() private query = '';
  /** The search field has focus: an empty field then shows recent searches under it. */
  @state() private searchFocused = false;
  /** Recent search picked with the arrow keys. */
  @state() private recentIndex = -1;
  private recentTimer?: number;
  @state() private palette: RGB[] = FALLBACK;
  @state() private prevPalette: RGB[] | null = null;
  @state() private look: Appearance = DEFAULT_APPEARANCE;
  @state() private artUrl?: string;
  /** The library page shown when not searching (Home unless the source has a library). */
  @state() private page: LibraryPage = 'home';
  /** Bumped when the current page is picked again: it goes back to its top level. */
  @state() private pageNonce = 0;
  private paletteUrl?: string;
  private ro?: ResizeObserver;

  constructor() {
    super();
    new StoreController(this, () => this.store);
  }

  static styles = [
    shared,
    css`
      :host {
        display: block;
        position: relative;
        height: 100%;
        min-height: 440px;
        overflow: hidden;
        background: #121218;
        isolation: isolate;
        container-type: inline-size;
      }
      .backdrop,
      .backdrop-prev {
        position: absolute;
        inset: -10%;
        z-index: -2;
        filter: blur(30px) saturate(1.1);
        transition: opacity 1.2s ease;
      }
      .backdrop-prev {
        z-index: -3;
      }
      .backdrop-art {
        position: absolute;
        inset: -12%;
        width: 124%;
        height: 124%;
        z-index: -2;
        object-fit: cover;
        filter: blur(70px) saturate(1.35) brightness(0.8);
        opacity: 0;
        transition: opacity 1s ease;
      }
      .backdrop-art.on {
        opacity: 0.8;
      }
      .shade {
        position: absolute;
        inset: 0;
        z-index: -1;
        background: linear-gradient(rgba(0, 0, 0, 0.05), rgba(0, 0, 0, 0.45));
        transition: background-color 0.4s;
      }
      .shell {
        position: absolute;
        inset: 0;
        display: flex;
        gap: 10px;
        padding: 10px;
      }
      .column {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      /* Library sidebar (wide layouts). */
      .sidebar {
        flex: none;
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 10px 8px;
        border-radius: var(--so-radius);
        overflow-y: auto;
        scrollbar-width: none;
      }
      .sidebar .group {
        padding: 16px 10px 6px;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--so-tertiary);
      }
      .nav {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 34px;
        padding: 0 10px;
        border-radius: 10px;
        font-size: 14px;
        font-weight: 500;
        text-align: left;
        color: var(--so-text);
        transition: background 0.15s;
      }
      .nav .icon {
        color: var(--so-accent);
      }
      .nav:hover {
        background: var(--so-fill);
      }
      .nav[aria-current='page'] {
        background: color-mix(in srgb, var(--so-accent) 28%, transparent);
      }
      .nav[aria-current='page'] .icon {
        color: var(--so-text);
      }
      /* Library pages (narrow layouts): a row of buttons under the search field. */
      .pages {
        display: flex;
        gap: 6px;
        padding: 0 14px;
        overflow-x: auto;
        scrollbar-width: none;
        flex: none;
      }
      .pages::-webkit-scrollbar {
        display: none;
      }
      .pages .capsule {
        flex: none;
        height: 30px;
        color: var(--so-secondary);
      }
      .pages .capsule.icon-only {
        width: 38px;
        padding: 0;
        justify-content: center;
      }
      .pages .capsule[aria-current='page'] {
        background: color-mix(in srgb, var(--so-accent) 30%, transparent);
        color: var(--so-text);
      }
      .top {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 36px;
        padding: 0 14px;
      }
      .search-wrap {
        flex: 1;
        max-width: 640px;
        min-width: 0;
        position: relative;
      }
      .recents {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        right: 0;
        z-index: 30;
        padding: 4px 6px 6px;
        border-radius: 16px;
        background: rgba(30, 30, 34, 0.97);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.4);
        border: 1px solid rgba(255, 255, 255, 0.08);
      }
      .recents-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 8px 4px;
        font-size: 12px;
        font-weight: 600;
        color: var(--so-secondary);
      }
      .recents .link {
        background: none;
        border: none;
        color: var(--so-secondary);
        font: inherit;
        font-weight: 400;
        cursor: pointer;
        padding: 0;
      }
      .recents .link:hover {
        color: var(--so-text);
      }
      .recent {
        display: flex;
        align-items: center;
        gap: 10px;
        height: 34px;
        padding: 0 8px;
        border-radius: 8px;
        cursor: pointer;
        color: var(--so-text);
        font-size: 14px;
      }
      .recent > svg {
        color: var(--so-secondary);
        flex: none;
      }
      .recent span {
        flex: 1;
        min-width: 0;
      }
      .recent:hover,
      .recent.active {
        background: color-mix(in srgb, var(--so-accent) 30%, transparent);
      }
      .recent .forget {
        display: none;
        background: none;
        border: none;
        color: var(--so-secondary);
        cursor: pointer;
        padding: 4px;
      }
      .recent:hover .forget {
        display: inline-flex;
      }
      @media (hover: none) {
        .recent .forget {
          display: inline-flex;
        }
      }
      .search {
        width: 100%;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 8px;
        height: 36px;
        padding: 0 12px;
        border-radius: 999px;
        color: var(--so-secondary);
      }
      .search input {
        flex: 1;
        min-width: 0;
        background: none;
        border: none;
        outline: none;
        color: var(--so-text);
        font: inherit;
        font-size: 14px;
      }
      /* Our own clear button replaces the browser's built-in one. */
      .search input::-webkit-search-cancel-button,
      .search input::-webkit-search-decoration {
        -webkit-appearance: none;
        appearance: none;
        display: none;
      }
      .search input::placeholder {
        color: var(--so-tertiary);
      }
      .search .clear {
        display: grid;
        place-items: center;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.2);
        color: #111;
      }
      .top .spacer {
        flex: 1;
      }
      .qbtn {
        margin-left: auto;
      }
      .top .round {
        width: 36px;
        height: 36px;
      }
      .heading {
        font-size: 13px;
        font-weight: 600;
        color: var(--so-secondary);
        letter-spacing: 0.02em;
      }
      .main {
        flex: 1;
        min-height: 0;
        position: relative;
      }
      .scroller {
        position: absolute;
        inset: 0;
        padding: 6px 14px 24px;
        -webkit-mask-image: linear-gradient(transparent 0, black 14px, black calc(100% - 14px), transparent 100%);
        mask-image: linear-gradient(transparent 0, black 14px, black calc(100% - 14px), transparent 100%);
      }
      .fade {
        animation: fade 0.3s ease;
      }
      @keyframes fade {
        from {
          opacity: 0;
          transform: scale(0.985);
        }
      }
      .state {
        position: absolute;
        inset: 0;
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 14px;
        text-align: center;
        padding: 30px;
      }
      .state .big {
        font-size: 20px;
        font-weight: 600;
      }
      .spinner {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 3px solid rgba(255, 255, 255, 0.18);
        border-top-color: white;
        animation: spin 0.9s linear infinite;
      }
      @keyframes spin {
        to {
          transform: rotate(1turn);
        }
      }
      /* popovers */
      .scrim {
        position: absolute;
        inset: 0;
        z-index: 10;
      }
      .scrim.sheet {
        background: rgba(0, 0, 0, 0.35);
        animation: fadein 0.2s ease;
      }
      @keyframes fadein {
        from {
          opacity: 0;
        }
      }
      .pop {
        position: absolute;
        z-index: 11;
        border-radius: 18px;
        background: var(--sonora-pop, rgba(36, 36, 44, 0.82));
        -webkit-backdrop-filter: blur(40px) saturate(180%);
        backdrop-filter: blur(40px) saturate(180%);
        border: 0.5px solid rgba(255, 255, 255, 0.14);
        box-shadow:
          0 20px 60px rgba(0, 0, 0, 0.45),
          inset 0 1px 0 rgba(255, 255, 255, 0.08);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: pop 0.22s cubic-bezier(0.3, 1.3, 0.6, 1);
        transform-origin: var(--origin, bottom center);
      }
      .pop > .scroll {
        min-height: 0;
        flex: 1;
      }
      .pop.sheet {
        left: 6px !important;
        right: 6px;
        bottom: 6px !important;
        top: auto !important;
        width: auto !important;
        max-height: 82% !important;
        border-radius: 22px;
        animation: sheet 0.28s cubic-bezier(0.2, 1, 0.4, 1);
      }
      .grabber {
        width: 36px;
        height: 5px;
        border-radius: 3px;
        background: rgba(255, 255, 255, 0.3);
        margin: 7px auto 0;
        flex: none;
      }
      @keyframes pop {
        from {
          opacity: 0;
          transform: scale(0.94);
        }
      }
      @keyframes sheet {
        from {
          transform: translateY(40%);
          opacity: 0;
        }
      }
      .toast {
        position: absolute;
        left: 50%;
        bottom: 128px;
        transform: translateX(-50%);
        z-index: 20;
        display: flex;
        align-items: center;
        gap: 8px;
        max-width: calc(100% - 40px);
        padding: 10px 16px;
        border-radius: 999px;
        background: rgba(120, 30, 30, 0.6);
        -webkit-backdrop-filter: blur(20px);
        backdrop-filter: blur(20px);
        border: 0.5px solid rgba(255, 120, 110, 0.3);
        font-size: 14px;
        animation: fadein 0.2s;
        cursor: pointer;
      }
      .toast.notice {
        background: var(--so-glass-strong);
        border-color: var(--so-hairline);
      }
      .toast.notice .icon {
        color: #30d158;
      }
      .offline-banner {
        font-size: 12px;
        color: var(--so-secondary);
        display: flex;
        align-items: center;
        gap: 6px;
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (Math.abs(width - this.width) > 0.5) this.width = width;
      if (Math.abs(height - this.height) > 0.5) this.height = height;
    });
    this.ro.observe(this);
    this.addEventListener('so-popover', this.onPopover as EventListener);
    this.addEventListener('so-popover-close', this.onPopoverClose);
    this.addEventListener('toggle-expanded', this.onToggleExpanded);
    this.addEventListener('keydown', this.onKey);
    this.addEventListener('so-focus-search', this.onFocusSearch);
    if (this.keyboard) window.addEventListener('keydown', this.onGlobalKey);
    this.store?.start();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.ro?.disconnect();
    this.removeEventListener('so-popover', this.onPopover as EventListener);
    this.removeEventListener('so-popover-close', this.onPopoverClose);
    this.removeEventListener('toggle-expanded', this.onToggleExpanded);
    this.removeEventListener('keydown', this.onKey);
    this.removeEventListener('so-focus-search', this.onFocusSearch);
    window.removeEventListener('keydown', this.onGlobalKey);
    this.store?.stop();
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('source') && this.source && this.store?.source !== this.source) {
      this.store?.stop();
      this.store = new SonoraStore(this.source, { storageKey: this.storageKey, defaultPlayerId: this.defaultPlayer });
      this.expanded = this.store.pref('expanded') === '1';
      const page = this.store.pref('page');
      this.page = isLibraryPage(page) ? page : 'home';
      this.loadLook();
      if (this.isConnected) this.store.start();
    }
    else if (changed.has('appearanceDefaults')) this.loadLook();
    this.updatePalette();
  }

  protected updated(changed: PropertyValues<this>) {
    if (changed.has('look' as keyof SonoraApp)) {
      for (const [k, v] of Object.entries(appearanceVars(this.look))) {
        if (v) this.style.setProperty(k, v);
        else this.style.removeProperty(k);
      }
    }
  }

  /** The user's own choice (saved per card / panel) over the card's configured defaults. */
  private loadLook() {
    let saved: Partial<Appearance> | null = null;
    try {
      saved = JSON.parse(this.store?.pref('appearance') ?? 'null');
    } catch {
      saved = null;
    }
    this.look = normalizeAppearance(saved, normalizeAppearance(this.appearanceDefaults));
  }

  private onAppearance = (e: CustomEvent<Appearance>) => {
    e.stopPropagation();
    this.look = normalizeAppearance(e.detail);
    this.store?.save('appearance', JSON.stringify(this.look));
  };

  private updatePalette() {
    const g = this.store?.selectedGroup;
    const url = this.store?.source.artUrl(g?.track?.artUrl);
    this.artUrl = url;
    if (url === this.paletteUrl) return;
    this.paletteUrl = url;
    if (!url) {
      this.setPalette(FALLBACK);
      return;
    }
    paletteFor(url).then((p) => {
      if (this.paletteUrl === url) this.setPalette(p ?? FALLBACK);
    });
  }

  private setPalette(p: RGB[]) {
    if (p === this.palette) return;
    this.prevPalette = this.palette;
    this.palette = p;
  }

  private onPopover = (e: CustomEvent<PopoverEventDetail>) => {
    e.stopPropagation();
    this.pop = e.detail;
  };
  private onPopoverClose = () => {
    this.pop = null;
  };
  /** Library pages exist when the source can list the services' collections. */
  private get hasLibrary() {
    return !!this.store?.source.caps.library;
  }
  /** The page in effect (always Home without a library). */
  private get currentPage(): LibraryPage {
    return this.hasLibrary ? this.page : 'home';
  }
  private get wide() {
    return this.hasLibrary && !!this.store?.isConnected && this.width >= SIDEBAR_MIN_WIDTH;
  }
  /** Width of the column right of the sidebar. */
  private get contentWidth() {
    return this.wide ? this.width - SIDEBAR_WIDTH - 10 : this.width;
  }

  /** Like the Mac: picking a page ends the search and collapses Now Playing. */
  private selectPage(p: LibraryPage) {
    const showing = p === this.page && !this.query.trim() && !this.expanded;
    if (showing) this.pageNonce++;
    this.page = p;
    this.query = '';
    if (this.expanded) {
      this.expanded = false;
      this.store?.save('expanded', '0');
    }
    this.store?.save('page', p === 'home' ? null : p);
  }

  private navButton(p: LibraryPage) {
    return html`<button class="nav" aria-current=${p === this.currentPage ? 'page' : 'false'} @click=${() => this.selectPage(p)}>
      ${icon(PAGE_ICONS[p], 18)}<span class="ellipsis">${PAGE_TITLES[p]}</span>
    </button>`;
  }

  private renderSidebar() {
    return html`<nav class="sidebar glass" style="width:${SIDEBAR_WIDTH}px" aria-label="Library">
      ${this.navButton('home')}
      <div class="group" role="presentation">Library</div>
      ${LIBRARY_PAGES.map((p) => this.navButton(p))}
    </nav>`;
  }

  private renderPageRow() {
    const compact = this.width < COMPACT_PAGES_WIDTH;
    const current = this.currentPage;
    return html`<nav class="pages" aria-label="Library">
      ${(['home', ...LIBRARY_PAGES] as LibraryPage[]).map((p) => {
        const iconOnly = compact && p !== current;
        return html`<button
          class="capsule ${iconOnly ? 'icon-only' : ''}"
          aria-current=${p === current ? 'page' : 'false'}
          title=${PAGE_TITLES[p]}
          aria-label=${PAGE_TITLES[p]}
          @click=${() => this.selectPage(p)}
        >
          ${icon(PAGE_ICONS[p], 16)}${iconOnly ? nothing : html`<span>${PAGE_TITLES[p]}</span>`}
        </button>`;
      })}
    </nav>`;
  }

  private onToggleExpanded = () => {
    this.expanded = !this.expanded;
    this.store?.save('expanded', this.expanded ? '1' : '0');
  };
  /** A click on empty space in Home (not on a tile, button or field) ends editing. */
  private onHomeBackground = (e: Event) => {
    const home = this.renderRoot.querySelector('so-home');
    if (!home?.isEditing) return;
    const interactive = e.composedPath().some(
      (t) => t instanceof HTMLElement && (t.matches('button, input, a, [role="button"], so-tile, [data-id]') || t.hasAttribute('data-nodrag')),
    );
    if (!interactive) home.setEditing(false);
  };

  private onSearchInput = (e: Event) => {
    const value = (e.target as HTMLInputElement).value;
    this.query = value;
    this.recentIndex = -1;
    // Remember a search once the user pauses on it.
    window.clearTimeout(this.recentTimer);
    if (value.trim()) this.recentTimer = window.setTimeout(() => this.query === value && this.store?.addRecentSearch(value), 2000);
  };

  private onSearchKey = (e: KeyboardEvent) => {
    const recents = this.showsRecents ? this.store!.recentSearches : [];
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && recents.length) {
      e.preventDefault();
      const next = this.recentIndex + (e.key === 'ArrowDown' ? 1 : -1);
      this.recentIndex = next < 0 ? -1 : Math.min(next, recents.length - 1);
    } else if (e.key === 'Enter') {
      if (!this.query && recents[this.recentIndex]) this.pickRecent(recents[this.recentIndex]);
      else this.store?.addRecentSearch(this.query);
    } else if (e.key === 'Escape' && this.recentIndex >= 0) {
      this.recentIndex = -1;
      e.stopPropagation();
    }
  };

  private get showsRecents() {
    return this.searchFocused && !this.query && !!this.store?.isConnected && (this.store?.recentSearches.length ?? 0) > 0;
  }

  private pickRecent(term: string) {
    this.query = term;
    this.recentIndex = -1;
    this.store?.addRecentSearch(term);
  }

  private renderRecents() {
    if (!this.showsRecents) return nothing;
    const s = this.store!;
    // mousedown is prevented so the field keeps focus (and the list stays) while clicking.
    return html`<div class="recents glass" role="listbox" aria-label="Recent searches" @mousedown=${(e: Event) => e.preventDefault()}>
      <div class="recents-head">
        <span>Recent Searches</span>
        <button class="link" @click=${() => s.clearRecentSearches()}>Clear</button>
      </div>
      ${s.recentSearches.map(
        (term, i) => html`<div
          class="recent ${i === this.recentIndex ? 'active' : ''}"
          role="option"
          aria-selected=${i === this.recentIndex}
          @click=${() => this.pickRecent(term)}
        >
          ${icon(I.history, 16)}
          <span class="ellipsis">${term}</span>
          <button
            class="forget"
            title="Remove from recent searches"
            @click=${(e: Event) => {
              e.stopPropagation();
              s.removeRecentSearch(term);
            }}
          >
            ${icon(I.close, 12)}
          </button>
        </div>`,
      )}
    </div>`;
  }

  /** Favorites are added from search results: "Add" tiles bring the search field into focus. */
  private onFocusSearch = () => {
    this.pop = null;
    const input = this.renderRoot.querySelector<HTMLInputElement>('.search input');
    input?.focus();
    input?.select();
  };
  private onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      // Handled here: Home's own Escape (end editing) waits for the next press.
      if (this.pop) {
        this.pop = null;
        e.preventDefault();
      } else if (this.query) {
        this.query = '';
        e.preventDefault();
      }
    }
  };
  private onGlobalKey = (e: KeyboardEvent) => {
    const path = e.composedPath();
    const typing = path.some((t) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.isContentEditable));
    if (e.key === ' ' && !typing && !this.pop) {
      e.preventDefault();
      this.store?.togglePlayPause();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f' && this.source?.caps.search) {
      e.preventDefault();
      this.renderRoot.querySelector<HTMLInputElement>('.search input')?.focus();
    } else if (e.key === 'Escape') {
      this.onKey(e);
    }
  };

  // ------------------------------------------------------------------ popovers

  private popContent(r: PopoverRequest) {
    const s = this.store!;
    switch (r.kind) {
      case 'rooms':
        return html`<so-rooms .store=${s}></so-rooms>`;
      case 'volumes':
        return html`<so-room-volumes .store=${s} ?showGroupVolume=${!!r.showGroupVolume}></so-room-volumes>`;
      case 'clock':
        return html`<so-clock .store=${s}></so-clock>`;
      case 'queue':
        return html`<so-queue .store=${s}></so-queue>`;
      case 'appearance':
        return html`<so-appearance .value=${this.look} @appearance-change=${this.onAppearance}></so-appearance>`;
      case 'item':
        return html`<so-item-menu .store=${s} .item=${r.item} .anchor=${this.pop?.anchor}></so-item-menu>`;
      case 'media':
        return html`<so-media-menu .store=${s} .item=${r.item}></so-media-menu>`;
      case 'playlist':
        return html`<so-playlist-detail .store=${s} .item=${r.item}></so-playlist-detail>`;
      case 'prompt':
        return html`<so-prompt
          heading=${r.heading}
          placeholder=${r.placeholder ?? 'Name'}
          .value=${r.value ?? ''}
          confirmLabel=${r.confirmLabel}
          @submit=${(e: CustomEvent<string>) => {
            this.pop = null;
            r.run(e.detail);
          }}
          @cancel=${() => (this.pop = null)}
        ></so-prompt>`;
      case 'actions':
        return html`<so-actions
          heading=${r.heading}
          .actions=${r.actions}
          @pick=${(e: CustomEvent<number>) => {
            this.pop = null;
            r.actions[e.detail]?.run();
          }}
        ></so-actions>`;
      case 'confirm':
        return html`<so-confirm
          heading=${r.heading}
          message=${r.message ?? ''}
          confirmLabel=${r.confirmLabel}
          @confirm=${() => {
            this.pop = null;
            r.run();
          }}
          @cancel=${() => (this.pop = null)}
        ></so-confirm>`;
    }
  }

  private renderPopover() {
    const p = this.pop;
    if (!p || !this.store) return nothing;
    const sheet = this.width < 560 && !SMALL.has(p.request.kind);
    const host = this.getBoundingClientRect();
    const a = p.anchor.getBoundingClientRect();
    const w = Math.min(WIDTHS[p.request.kind], this.width - 20);
    const cx = a.left + a.width / 2 - host.left;
    const left = Math.max(10, Math.min(cx - w / 2, this.width - w - 10));
    const below = a.top + a.height / 2 - host.top < this.height / 2;
    let style: string;
    if (p.request.kind === 'playlist') {
      // A track list wants height: use the whole space below the top bar.
      style = `left:${left}px;top:54px;width:${w}px;max-height:${this.height - 64}px;--origin:top center`;
    } else if (below) {
      const top = a.bottom - host.top + 8;
      style = `left:${left}px;top:${top}px;width:${w}px;max-height:${this.height - top - 10}px;--origin:top center`;
    } else {
      const bottom = host.bottom - a.top + 8;
      style = `left:${left}px;bottom:${bottom}px;width:${w}px;max-height:${this.height - bottom - 10}px;--origin:bottom center`;
    }
    const isQueue = p.request.kind === 'queue';
    // Up Next sizes to its content (it can grow, e.g. with the Save as Playlist field), up to 540 px.
    if (isQueue && !sheet) style = style.replace(/max-height:([\d.]+)px/, (_, v) => `max-height:${Math.min(540, Number(v))}px`);
    return html`<div class="scrim ${sheet ? 'sheet' : ''}" @click=${() => (this.pop = null)}></div>
      <div class="pop ${sheet ? 'sheet' : ''}" style=${style} role="dialog">
        ${sheet ? html`<div class="grabber"></div>` : nothing}
        ${isQueue
          ? html`<div style="display:flex;flex-direction:column;min-height:0;height:auto;max-height:inherit">
              ${this.popContent(p.request)}
            </div>`
          : html`<div class="scroll">${this.popContent(p.request)}</div>`}
      </div>`;
  }

  // ------------------------------------------------------------------ main

  private renderMain() {
    const s = this.store!;
    const searching = this.query.trim().length > 0 && s.isConnected;
    if (searching) {
      return html`<div class="scroller scroll"><so-search class="fade" .store=${s} .query=${this.query}></so-search></div>`;
    }
    switch (s.household.status) {
      case 'connected':
        if (s.selectedGroup) {
          const w = this.contentWidth;
          if (this.expanded) return html`<so-now-playing class="fade" .store=${s} .width=${w} .height=${this.height - 170}></so-now-playing>`;
          const page = this.currentPage;
          // Keyed: a new page (or the same one picked again) starts at the top, without a browse stack.
          return keyed(
            `${page}:${this.pageNonce}`,
            page === 'home'
              ? html`<div class="scroller scroll" @click=${this.onHomeBackground}><so-home class="fade" .store=${s} .width=${w - 48}></so-home></div>`
              : html`<div class="scroller scroll"><so-library-page class="fade" .store=${s} .page=${page} .width=${w - 48}></so-library-page></div>`,
          );
        }
        return html`<div class="state"><div class="big">No Rooms</div><div class="secondary">No Sonos rooms were found.</div></div>`;
      case 'unreachable':
        return html`<div class="state">
          ${icon(I.offline, 40)}
          <div class="big">Can't Find Your Speakers</div>
          <div class="secondary">Make sure Sonora is on the same network as your Sonos system.</div>
          ${this.source?.reconnect ? html`<button class="capsule prominent" @click=${() => this.source?.reconnect?.()}>Try Again</button>` : nothing}
        </div>`;
      default:
        return html`<div class="state"><div class="spinner"></div><div class="secondary" style="font-size:17px">Looking for speakers…</div></div>`;
    }
  }

  render() {
    const s = this.store;
    if (!s) return html`<div class="state"><div class="spinner"></div></div>`;
    const searching = this.query.trim().length > 0;
    const caps = s.source.caps;
    const look = this.look;
    const preset = presetPalette(look.background);
    const prev = preset || look.background === 'black' ? null : this.prevPalette;
    const mesh = look.background === 'black' ? '#000' : meshCss(preset ?? this.palette);
    const blurArt = look.background === 'blurred' && this.artUrl;
    const dim = this.expanded && !searching ? look.dim * 0.3 : look.dim;
    return html`
      ${prev ? html`<div class="backdrop-prev" style="background:${meshCss(prev)}"></div>` : nothing}
      <div class="backdrop" style="background:${mesh}"></div>
      ${blurArt
        ? html`<img
            class="backdrop-art"
            src=${this.artUrl!}
            alt=""
            referrerpolicy="no-referrer"
            @load=${(e: Event) => (e.target as HTMLElement).classList.add('on')}
          />`
        : nothing}
      <div class="shade" style="background-color:rgba(0,0,0,${dim.toFixed(3)})"></div>
      <div class="shell">
        ${this.wide ? this.renderSidebar() : nothing}
        <div class="column">
          <div class="top" style=${s.isConnected ? '' : 'visibility:hidden'}>
            ${caps.search
              ? html`<div class="search-wrap">
                  <label class="search glass">
                    ${icon(I.search, 18)}
                    <input
                      type="search"
                      placeholder="Search music"
                      aria-label="Search"
                      aria-autocomplete="list"
                      .value=${this.query}
                      @input=${this.onSearchInput}
                      @focus=${() => (this.searchFocused = true)}
                      @blur=${() => {
                        this.searchFocused = false;
                        this.recentIndex = -1;
                      }}
                      @keydown=${this.onSearchKey}
                    />
                    ${this.query ? html`<button class="clear" title="Clear" @click=${() => (this.query = '')}>${icon(I.close, 14)}</button>` : nothing}
                  </label>
                  ${this.renderRecents()}
                </div>`
              : html`<span class="heading">${this.expanded ? 'Now Playing' : PAGE_TITLES[this.currentPage]}</span>`}
            ${caps.search ? nothing : html`<span class="spacer"></span>`}
            ${s.online ? nothing : html`<span class="offline-banner">${icon(I.offline, 14)} Reconnecting…</span>`}
            <button
              class="round glass qbtn ${this.pop?.request.kind === 'appearance' ? 'active' : ''}"
              title="Appearance"
              @click=${(e: Event) => (this.pop = this.pop?.request.kind === 'appearance' ? null : { request: { kind: 'appearance' }, anchor: e.currentTarget as Element })}
            >
              ${icon(I.palette, 18)}
            </button>
            <button
              class="round glass ${this.pop?.request.kind === 'queue' ? 'active' : ''}"
              title="Up Next"
              @click=${(e: Event) => (this.pop = this.pop?.request.kind === 'queue' ? null : { request: { kind: 'queue' }, anchor: e.currentTarget as Element })}
            >
              ${icon(I.list, 18)}
            </button>
          </div>
          ${this.hasLibrary && s.isConnected && !this.wide && !(this.expanded && !searching) ? this.renderPageRow() : nothing}
          <div class="main">${this.renderMain()}</div>
          ${s.isConnected
            ? html`<so-player-bar .store=${s} .width=${this.contentWidth - 20} .expanded=${this.expanded} .open=${this.pop?.request.kind ?? null}></so-player-bar>`
            : nothing}
        </div>
      </div>
      ${this.renderPopover()}
      ${s.errorMessage
        ? html`<div class="toast" role="alert" @click=${() => s.dismissError()}>${icon(I.alert, 18)}<span class="ellipsis">${s.errorMessage}</span></div>`
        : s.notice
          ? html`<div class="toast notice" role="status" @click=${() => s.dismissNotice()}>${icon(I.check, 18)}<span class="ellipsis">${s.notice}</span></div>`
          : nothing}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sonora-app': SonoraApp;
  }
}
