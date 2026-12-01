/** Derives a 3×3 color palette from artwork for the tinted backdrop (port of the Mac app's Palette). */

export type RGB = [number, number, number];

export const FALLBACK: RGB[] = [
  [0.2, 0.13, 0.3],
  [0.32, 0.16, 0.28],
  [0.45, 0.2, 0.22],
  [0.14, 0.16, 0.34],
  [0.28, 0.18, 0.36],
  [0.52, 0.26, 0.2],
  [0.08, 0.1, 0.22],
  [0.16, 0.12, 0.26],
  [0.3, 0.16, 0.18],
];

const cache = new Map<string, Promise<RGB[] | null>>();

export function paletteFor(url: string): Promise<RGB[] | null> {
  let p = cache.get(url);
  if (!p) {
    p = extract(url);
    cache.set(url, p);
    if (cache.size > 60) cache.delete(cache.keys().next().value!);
  }
  return p;
}

function extract(url: string): Promise<RGB[] | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.onload = () => {
      try {
        const side = 24;
        const c = document.createElement('canvas');
        c.width = c.height = side;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, side, side);
        const px = ctx.getImageData(0, 0, side, side).data; // throws when the image is cross-origin without CORS
        const cell = side / 3;
        let out: RGB[] = [];
        for (let gy = 0; gy < 3; gy++)
          for (let gx = 0; gx < 3; gx++) {
            let r = 0,
              g = 0,
              b = 0;
            for (let y = gy * cell; y < (gy + 1) * cell; y++)
              for (let x = gx * cell; x < (gx + 1) * cell; x++) {
                const i = (y * side + x) * 4;
                r += px[i];
                g += px[i + 1];
                b += px[i + 2];
              }
            const n = cell * cell * 255;
            out.push(tune([r / n, g / n, b / n]));
          }
        // Black-and-white art makes a lifeless grey wash; blend it with the tinted default.
        const sat = out.map(([r, g, b]) => {
          const mx = Math.max(r, g, b),
            mn = Math.min(r, g, b);
          return mx === 0 ? 0 : (mx - mn) / mx;
        });
        if (sat.reduce((a, b) => a + b, 0) / sat.length < 0.18) {
          out = out.map((c, i) => c.map((v, k) => v * 0.45 + FALLBACK[i][k] * 0.55) as RGB);
        }
        resolve(out);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function tune([r, g, b]: RGB): RGB {
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b);
  const v = mx;
  const s = mx === 0 ? 0 : (mx - mn) / mx;
  let h = 0;
  if (mx !== mn) {
    if (mx === r) h = ((g - b) / (mx - mn) + 6) % 6;
    else if (mx === g) h = (b - r) / (mx - mn) + 2;
    else h = (r - g) / (mx - mn) + 4;
    h /= 6;
  }
  const s2 = Math.min(1, s * 1.25 + 0.05);
  const v2 = Math.min(0.62, Math.max(0.16, v * 0.85));
  const f = (n: number) => {
    const k = (n + h * 6) % 6;
    return v2 - v2 * s2 * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [f(5), f(3), f(1)];
}

export const rgbCss = ([r, g, b]: RGB, a = 1) => `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)} / ${a})`;

/** A soft mesh-like gradient from a 3×3 palette. */
export function meshCss(p: RGB[]): string {
  const pos = [
    [0, 0],
    [50, 0],
    [100, 0],
    [0, 50],
    [50, 50],
    [100, 50],
    [0, 100],
    [50, 100],
    [100, 100],
  ];
  const layers = p.map((c, i) => `radial-gradient(circle at ${pos[i][0]}% ${pos[i][1]}%, ${rgbCss(c)} 0%, ${rgbCss(c, 0)} 62%)`);
  return [...layers, rgbCss(p[4])].join(', ');
}
