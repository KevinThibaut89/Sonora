import { css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { LinkRequest, MediaItem, MusicService, QueueAction, SearchCategory } from '../model';
import { StoreElement } from './base';
import { menuCss } from './editing';
import { I, icon } from './icons';
import { MediaBrowser, mediaCss } from './media';
import { shared } from './styles';
import './artwork';
import './library';
import './strip';
import './editing';

interface Section {
  category: SearchCategory;
  items: MediaItem[];
}

/** Search a music service (and your favorites); browse albums, artists and playlists. */
@customElement('so-search')
export class Search extends MediaBrowser {
  @property() query = '';
  @state() private sections: Section[] | null = null;
  @state() private loading = false;
  @state() private error: string | null = null;
  @state() private linking: LinkRequest | null = null;
  private serial = 0;
  private revision = 0;
  private debounce?: number;
  private categories = new Map<number, SearchCategory[]>();

  static styles = [
    shared,
    mediaCss,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 26px;
      }
      .head {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .chips {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .chips .capsule {
        height: 28px;
        font-size: 12.5px;
      }
      section {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .card {
        padding: 20px;
        border-radius: var(--so-radius);
        display: flex;
        flex-direction: column;
        gap: 10px;
        align-items: flex-start;
        max-width: 520px;
      }
      .code {
        font-size: 26px;
        font-weight: 700;
        letter-spacing: 0.1em;
      }
    `,
  ];

  private get service(): MusicService | undefined {
    const usable = this.store.services.filter((s) => s.linked || s.needsSignIn);
    const id = Number(this.store.pref('searchService'));
    return usable.find((s) => s.id === id) ?? usable.find((s) => s.linked) ?? usable[0];
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('query')) {
      this.stack = [];
      this.schedule();
    }
  }

  connectedCallback() {
    super.connectedCallback();
    this.revision = this.store.mediaRevision;
    this.schedule();
  }

  protected updated() {
    // A service playlist was renamed or deleted: refresh results, leave a deleted one's page.
    if (this.store.mediaRevision !== this.revision) {
      this.revision = this.store.mediaRevision;
      this.stack = [];
      this.schedule();
    }
  }

  private schedule() {
    clearTimeout(this.debounce);
    this.debounce = window.setTimeout(() => this.run(), 300);
  }

  private async run() {
    const term = this.query.trim();
    const svc = this.service;
    const serial = ++this.serial;
    if (!term || !svc || !svc.linked) {
      this.sections = null;
      return;
    }
    this.loading = true;
    try {
      let cats = this.categories.get(svc.id);
      if (!cats) {
        cats = await this.src.searchCategories(svc.id);
        this.categories.set(svc.id, cats);
      }
      let firstError: unknown = null;
      const results = await Promise.all(
        cats.map((c) =>
          this.src.search(svc.id, c.id, term, 16).catch((e) => {
            firstError ??= e;
            return [] as MediaItem[];
          }),
        ),
      );
      if (serial !== this.serial) return;
      const sections = cats.map((c, i) => ({ category: c, items: results[i] })).filter((s) => s.items.length);
      if (!sections.length && firstError) throw firstError;
      this.sections = sections;
      this.error = null;
    } catch (e) {
      if (serial === this.serial) this.error = e instanceof Error ? e.message : String(e);
    } finally {
      if (serial === this.serial) this.loading = false;
    }
  }

  private pick(s: MusicService) {
    this.store.save('searchService', String(s.id));
    this.sections = null;
    this.requestUpdate();
    this.schedule();
  }

  private async connect(s: MusicService) {
    try {
      const req = await this.src.beginLink(s.id);
      this.linking = req;
      window.open(req.url, '_blank', 'noopener');
      for (let i = 0; i < 150 && this.linking === req; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        if (this.linking !== req) return;
        if (await this.src.pollLink(req)) {
          this.linking = null;
          await this.store.loadServices();
          this.pick(s);
          return;
        }
      }
      this.linking = null;
    } catch (e) {
      this.linking = null;
      this.store.report(e);
    }
  }

  render() {
    if (this.stack.length) return this.browseView();
    const s = this.store;
    const q = this.query.trim().toLowerCase();
    const matches = [...s.visibleFavorites, ...s.playlists].filter((i) => i.title.toLowerCase().includes(q));
    const svc = this.service;
    const services = s.services.filter((x) => x.linked || x.needsSignIn);
    return html`
      <div class="head">
        <div class="title2">${svc?.name ?? 'Search'}</div>
        ${this.loading && this.sections ? html`<div class="spinner" style="width:16px;height:16px"></div>` : nothing}
        <span style="flex:1"></span>
        <div class="chips">
          ${services.map(
            (x) => html`<button class="capsule ${x.id === svc?.id ? 'active' : ''}" @click=${() => this.pick(x)}>${x.name}${x.linked ? '' : ' · Connect'}</button>`,
          )}
        </div>
      </div>
      ${matches.length
        ? html`<section>
            <so-strip heading="In Your Sonos Favorites">${matches.map((i) => html`<so-tile .store=${s} .item=${i}></so-tile>`)}</so-strip>
          </section>`
        : nothing}
      ${svc && !svc.linked
        ? html`<div class="card glass">
            <div class="headline">Connect ${svc.name}</div>
            <div class="secondary" style="font-size:14px">Sign in once to search ${svc.name} here. The sign-in is stored by the Sonora add-on.</div>
            ${this.linking
              ? html`${this.linking.showCode ? html`<div class="code">${this.linking.code}</div>` : nothing}
                  <div class="secondary" style="font-size:13px">Finish signing in on the page that opened…</div>
                  <div style="display:flex;gap:8px">
                    <a class="capsule" href=${this.linking.url} target="_blank" rel="noopener" style="text-decoration:none">${icon(I.external, 15)} Open Sign-In Page</a>
                    <button class="capsule" @click=${() => (this.linking = null)}>Cancel</button>
                  </div>`
              : html`<button class="capsule prominent" @click=${() => this.connect(svc)}>Connect ${svc.name}</button>`}
          </div>`
        : this.error
          ? html`<div class="secondary">${icon(I.alert, 18)} ${this.error}</div>`
          : this.sections == null
            ? q && svc
              ? html`<div class="center"><div class="spinner"></div></div>`
              : nothing
            : this.sections.length === 0
              ? html`<div class="secondary">No results for “${this.query.trim()}”.</div>`
              : this.sections.map((sec) => html`<section>${this.items(sec.items, sec.category.title)}</section>`)}
    `;
  }
}

/**
 * A search result's menu: queue actions, Add to Favorites, Add to Playlist (Sonos playlists and
 * your own playlists on that service) and, for a playlist you own on the service, Rename / Delete.
 */
@customElement('so-media-menu')
export class MediaMenu extends StoreElement {
  @property({ attribute: false }) item!: MediaItem;
  @state() private step: 'main' | 'add' | 'rename' | 'delete' = 'main';
  static styles = [shared, menuCss];

  private go(a: QueueAction) {
    this.store.playMedia(this.item, a);
    this.closePopover();
  }

  render() {
    const m = this.item;
    const s = this.store;
    const c = this.src.caps;
    switch (this.step) {
      case 'add':
        return html`<so-add-to-playlist .store=${s} .what=${m} @back=${() => (this.step = 'main')}></so-add-to-playlist>`;
      case 'rename':
        return html`<so-prompt
          heading="Rename Playlist"
          .value=${m.title}
          confirmLabel="Rename"
          @submit=${(e: CustomEvent<string>) => {
            s.renameServicePlaylist(m, e.detail);
            this.closePopover();
          }}
          @cancel=${() => (this.step = 'main')}
        ></so-prompt>`;
      case 'delete':
        return html`<so-confirm
          heading="Delete “${m.title}”?"
          message="The playlist is deleted from your ${s.serviceName(m.serviceId)} account."
          confirmLabel="Delete Playlist"
          @confirm=${() => {
            s.deleteServicePlaylist(m);
            this.closePopover();
          }}
          @cancel=${() => (this.step = 'main')}
        ></so-confirm>`;
    }
    const station = m.kind === 'station';
    // Only music goes into playlists: not stations, artists or folders.
    const addable = (m.kind === 'track' || m.kind === 'album' || m.kind === 'playlist') && (c.editPlaylists || c.servicePlaylists);
    const extras = c.editFavorites || addable || (m.editable && c.servicePlaylists);
    return html`<div class="head"><span class="ellipsis">${m.title}</span></div>
      ${station
        ? html`<button class="item" @click=${() => this.go('playNow')}>${icon(I.play, 18)} Play</button>`
        : html`<button class="item" @click=${() => this.go('playNow')}>${icon(I.play, 18)} Play Now</button>
            <button class="item" @click=${() => this.go('playNext')}>${icon(I.playNext, 18)} Play Next</button>
            <button class="item" @click=${() => this.go('addToEnd')}>${icon(I.addToQueue, 18)} Add to Queue</button>
            <div class="divider"></div>
            <button class="item" @click=${() => this.go('replaceQueue')}>${icon(I.replace, 18)} Replace Queue</button>`}
      ${extras ? html`<div class="divider"></div>` : nothing}
      ${c.editFavorites
        ? html`<button class="item" @click=${() => {
            s.addFavorite(m);
            this.closePopover();
          }}>${icon(I.favoriteAdd, 18)} Add to Favorites</button>`
        : nothing}
      ${addable ? html`<button class="item" @click=${() => (this.step = 'add')}>${icon(I.addToQueue, 18)} Add to Playlist…</button>` : nothing}
      ${m.editable && c.servicePlaylists
        ? html`<button class="item" @click=${() => (this.step = 'rename')}>${icon(I.pencil, 18)} Rename…</button>
            <button class="item destructive" @click=${() => (this.step = 'delete')}>${icon(I.trash, 18)} Delete Playlist</button>`
        : nothing}`;
  }
}
