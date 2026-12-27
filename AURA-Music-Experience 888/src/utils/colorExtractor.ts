import { Palette } from '../types';

const DEFAULT_PALETTE: Palette = {
  primary: '#8B5CF6',
  secondary: '#3B82F6',
  accent: '#EC4899',
};

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function colorSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === 0) return 0;
  return (max - min) / max;
}

function colorDistance(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export async function extractPaletteFromImage(imageUrl?: string): Promise<Palette> {
  if (!imageUrl) return DEFAULT_PALETTE;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(DEFAULT_PALETTE);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        const buckets = new Map<string, { r: number; g: number; b: number; count: number; score: number }>();

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          const brightness = (r + g + b) / 3;
          const sat = colorSaturation(r, g, b);

          // Avoid extreme blacks/whites when chromatic colors exist
          const qr = Math.round(r / 24) * 24;
          const qg = Math.round(g / 24) * 24;
          const qb = Math.round(b / 24) * 24;
          const key = `${qr},${qg},${qb}`;

          const weight = (sat > 0.2 ? 2.5 : 0.4) * (brightness > 25 && brightness < 235 ? 1.5 : 0.35);
          const prev = buckets.get(key);
          if (prev) {
            prev.count += 1;
            prev.score += weight;
          } else {
            buckets.set(key, { r: qr, g: qg, b: qb, count: 1, score: weight });
          }
        }

        const sorted = Array.from(buckets.values()).sort((x, y) => y.score - x.score);
        if (sorted.length === 0) {
          resolve(DEFAULT_PALETTE);
          return;
        }

        const first = sorted[0];
        const firstRgb: [number, number, number] = [first.r, first.g, first.b];

        let second = sorted.find((c) => colorDistance([c.r, c.g, c.b], firstRgb) > 75) || sorted[1] || first;
        const secondRgb: [number, number, number] = [second.r, second.g, second.b];

        let third =
          sorted.find(
            (c) =>
              colorDistance([c.r, c.g, c.b], firstRgb) > 75 &&
              colorDistance([c.r, c.g, c.b], secondRgb) > 65
          ) || second;

        resolve({
          primary: rgbToHex(first.r, first.g, first.b),
          secondary: rgbToHex(second.r, second.g, second.b),
          accent: rgbToHex(third.r, third.g, third.b),
        });
      } catch {
        resolve(DEFAULT_PALETTE);
      }
    };

    img.onerror = () => resolve(DEFAULT_PALETTE);
    img.src = imageUrl;
  });
}
