import { css, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { isPlaying } from '../model';
import { StoreElement } from './base';
import { sourceIcon } from './icons';
import { shared } from './styles';
import './artwork';

/** The expanded view: big artwork and the song. The player bar keeps owning the controls. */
@customElement('so-now-playing')
export class NowPlaying extends StoreElement {
  @property({ type: Number }) width = 1000;
  @property({ type: Number }) height = 600;

  static styles = [
    shared,
    css`
      :host {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100%;
        padding: 24px;
      }
      .wrap {
        display: flex;
        align-items: center;
        gap: 44px;
      }
      .wrap.stack {
        flex-direction: column;
        gap: 26px;
        text-align: center;
      }
      .art {
        flex: none;
        border-radius: 22px;
        box-shadow: 0 16px 50px rgba(0, 0, 0, 0.4);
        transition: transform 0.5s cubic-bezier(0.3, 1.4, 0.6, 1);
      }
      .art.paused {
        transform: scale(0.92);
      }
      .info {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-width: 440px;
        min-width: 0;
      }
      .stack .info {
        align-items: center;
      }
      .title {
        font-size: clamp(22px, 3.2vw, 30px);
        font-weight: 700;
        line-height: 1.15;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .artist {
        font-size: 19px;
        color: rgba(255, 255, 255, 0.78);
      }
      .album {
        font-size: 14px;
        color: rgba(255, 255, 255, 0.55);
      }
      .from {
        margin-top: 4px;
        font-size: 14px;
        font-weight: 500;
        color: rgba(255, 255, 255, 0.72);
      }
      .source {
        margin-top: 6px;
        font-size: 12px;
        color: rgba(255, 255, 255, 0.5);
      }
      .next {
        margin-top: 16px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 12px 8px 8px;
        border-radius: 12px;
        max-width: 100%;
        text-align: left;
      }
      .next so-artwork {
        width: 30px;
      }
      .next .l {
        font-size: 11px;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.5);
      }
      .next .v {
        font-size: 12px;
        color: rgba(255, 255, 255, 0.85);
      }
    `,
  ];

  render() {
    const g = this.store.selectedGroup;
    if (!g) return nothing;
    const t = g.track;
    const stack = !(this.width > 700 && this.height < 900) || this.width < 700;
    const art = Math.max(
      140,
      Math.min(stack ? Math.min(this.width * 0.7, this.height * 0.5) : Math.min(this.height * 0.68, this.width * 0.42), 440),
    );
    const album = t?.album ?? t?.station;
    const next = g.nextTrack;
    const sourceLabel =
      g.source === 'radio'
        ? t?.station ?? 'Radio'
        : g.source === 'tv'
          ? 'TV'
          : g.source === 'lineIn'
            ? 'Line-In'
            : g.source === 'queue' && g.queueLength > 0
              ? `Track ${g.queuePosition} of ${g.queueLength}`
              : '';
    return html`<div class="wrap ${stack ? 'stack' : ''}">
      <so-artwork
        class="art ${isPlaying(g) ? '' : 'paused'}"
        style="width:${art}px"
        .url=${this.src.artUrl(t?.artUrl)}
        .icon=${sourceIcon(g.source)}
        .seed=${t?.station ?? t?.title}
        radius="22"
      ></so-artwork>
      <div class="info">
        <div class="title">${t?.title || 'Nothing Playing'}</div>
        ${t?.artist ? html`<div class="artist ellipsis">${t.artist}</div>` : nothing}
        ${album && album !== t?.title && album !== t?.artist ? html`<div class="album ellipsis">${album}</div>` : nothing}
        ${g.playingFrom ? html`<div class="from ellipsis">Playing from ${g.playingFrom.kind} · ${g.playingFrom.title}</div>` : nothing}
        ${sourceLabel && sourceLabel !== album ? html`<div class="source">${g.name} · ${sourceLabel}</div>` : html`<div class="source">${g.name}</div>`}
        ${next && g.source === 'queue' && next.title
          ? html`<div class="next glass">
              <so-artwork .url=${this.src.artUrl(next.artUrl)} radius="5"></so-artwork>
              <div style="min-width:0">
                <div class="l">Up Next</div>
                <div class="v ellipsis">${[next.title, next.artist].filter(Boolean).join(' · ')}</div>
              </div>
            </div>`
          : nothing}
      </div>
    </div>`;
  }
}
