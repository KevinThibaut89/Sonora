import { css } from 'lit';

/** Design tokens + shared primitives (glass surfaces, round buttons, capsules, text styles). */
export const shared = css`
  :host {
    --so-accent: var(--sonora-accent, #0a84ff);
    --so-text: rgba(255, 255, 255, 0.96);
    --so-secondary: rgba(255, 255, 255, 0.62);
    --so-tertiary: rgba(255, 255, 255, 0.38);
    --so-hairline: rgba(255, 255, 255, 0.12);
    --so-glass: var(--sonora-glass, rgba(40, 40, 48, 0.42));
    --so-glass-blur: var(--sonora-glass-blur, blur(28px) saturate(170%));
    --so-glass-strong: var(--sonora-glass-strong, rgba(34, 34, 42, 0.78));
    --so-fill: rgba(255, 255, 255, 0.08);
    --so-fill-hover: rgba(255, 255, 255, 0.14);
    --so-radius: 22px;
    --so-font: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
    font-family: var(--so-font);
    color: var(--so-text);
    -webkit-font-smoothing: antialiased;
    -webkit-tap-highlight-color: transparent;
    box-sizing: border-box;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  .icon {
    fill: currentColor;
    flex: none;
    display: block;
  }
  button {
    font: inherit;
    color: inherit;
    background: none;
    border: none;
    padding: 0;
    margin: 0;
    cursor: pointer;
    -webkit-user-select: none;
    user-select: none;
  }
  button:disabled {
    cursor: default;
    opacity: 0.38;
  }
  button:focus-visible,
  input:focus-visible,
  select:focus-visible {
    outline: 2px solid var(--so-accent);
    outline-offset: 2px;
  }
  .glass {
    background: var(--so-glass);
    -webkit-backdrop-filter: var(--so-glass-blur);
    backdrop-filter: var(--so-glass-blur);
    border: 0.5px solid var(--so-hairline);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.07),
      0 8px 30px rgba(0, 0, 0, 0.22);
  }
  /* Round glass button (bar buttons, transport). */
  .round {
    display: inline-grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--so-fill);
    border: 0.5px solid rgba(255, 255, 255, 0.1);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
    transition:
      background 0.15s,
      transform 0.15s,
      color 0.15s;
    flex: none;
  }
  .round:hover:not(:disabled) {
    background: var(--so-fill-hover);
  }
  .round:active:not(:disabled) {
    transform: scale(0.92);
  }
  .round.active {
    color: var(--so-accent);
    background: color-mix(in srgb, var(--so-accent) 24%, transparent);
  }
  .capsule {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 30px;
    padding: 0 12px;
    border-radius: 999px;
    background: var(--so-fill);
    border: 0.5px solid rgba(255, 255, 255, 0.1);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
    transition: background 0.15s;
  }
  .capsule:hover:not(:disabled) {
    background: var(--so-fill-hover);
  }
  .capsule.active {
    background: color-mix(in srgb, var(--so-accent) 26%, transparent);
  }
  .capsule.prominent {
    background: var(--so-accent);
    color: white;
    border-color: transparent;
  }
  .capsule.destructive {
    color: #ff6961;
  }
  .ellipsis {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .secondary {
    color: var(--so-secondary);
  }
  .tertiary {
    color: var(--so-tertiary);
  }
  .caption {
    font-size: 12px;
  }
  .headline {
    font-size: 15px;
    font-weight: 600;
  }
  .title2 {
    font-size: 21px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .mono {
    font-variant-numeric: tabular-nums;
  }
  .section-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--so-secondary);
    padding: 0 4px;
  }
  /* iOS-style switch */
  .switch {
    position: relative;
    width: 38px;
    height: 22px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.18);
    transition: background 0.2s;
    flex: none;
  }
  .switch::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: white;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
    transition: transform 0.2s cubic-bezier(0.3, 1.4, 0.6, 1);
  }
  .switch[aria-checked='true'] {
    background: #30d158;
  }
  .switch[aria-checked='true']::after {
    transform: translateX(16px);
  }
  .row-toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    min-height: 30px;
    font-size: 14px;
    text-align: left;
  }
  .scroll {
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, 0.25) transparent;
  }
  .scroll::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }
  .scroll::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.2);
    border-radius: 8px;
    border: 2px solid transparent;
    background-clip: content-box;
  }
  .scroll::-webkit-scrollbar-track {
    background: transparent;
  }
  .divider {
    height: 0.5px;
    background: var(--so-hairline);
    margin: 2px 0;
  }
  @keyframes so-bars {
    0%,
    100% {
      transform: scaleY(0.35);
    }
    50% {
      transform: scaleY(1);
    }
  }
  /* Animated "now playing" bars. */
  .eq-bars {
    display: inline-flex;
    gap: 2px;
    align-items: flex-end;
    height: 12px;
  }
  .eq-bars i {
    width: 2.5px;
    height: 100%;
    border-radius: 2px;
    background: currentColor;
    transform-origin: bottom;
    transform: scaleY(0.4);
  }
  .eq-bars.on i {
    animation: so-bars 0.9s ease-in-out infinite;
  }
  .eq-bars.on i:nth-child(2) {
    animation-delay: -0.3s;
  }
  .eq-bars.on i:nth-child(3) {
    animation-delay: -0.6s;
  }
  @media (prefers-reduced-motion: reduce) {
    .eq-bars.on i {
      animation: none;
      transform: scaleY(0.7);
    }
  }
`;
