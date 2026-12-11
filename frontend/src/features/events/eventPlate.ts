import type { EventCategory } from '../../lib/types';

export type PlateMotif = 'waveform' | 'lattice' | 'lanes' | 'proscenium';

export interface PlatePrimitive {
  tag: 'rect' | 'circle' | 'line' | 'path';
  attrs: Record<string, string | number>;
}

export interface EventPlateSpec {
  viewBox: string;
  motif: PlateMotif;
  primitives: PlatePrimitive[];
  svg: string;
}

const VIEWBOX = '0 0 88 88';
const INK = 'currentColor';
const ACCENT = 'var(--accent)';

function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function seededRand(seed: number, step: number): number {
  const x = Math.imul(seed ^ (step * 0x9e3779b1), 0x85ebca6b) >>> 0;
  return (x % 1000) / 1000;
}

function buildWaveform(seed: number): PlatePrimitive[] {
  const count = 6 + (seed % 4);
  const gap = 3 + (seed % 2);
  const barW = Math.floor((68 - gap * (count - 1)) / count);
  const startX = Math.round((88 - (count * barW + (count - 1) * gap)) / 2);
  const accentIdx = seed % count;
  const bars: PlatePrimitive[] = [
    {
      tag: 'line',
      attrs: {
        x1: 8,
        y1: 44,
        x2: 80,
        y2: 44,
        stroke: INK,
        'stroke-opacity': 0.2,
        'stroke-width': 1,
      },
    },
  ];
  for (let i = 0; i < count; i += 1) {
    const h = 14 + Math.round(seededRand(seed, i + 1) * 44);
    const y = Math.round((88 - h) / 2);
    bars.push({
      tag: 'rect',
      attrs: {
        x: startX + i * (barW + gap),
        y,
        width: barW,
        height: h,
        fill: i === accentIdx ? ACCENT : INK,
        'fill-opacity': i === accentIdx ? 1 : 0.78,
      },
    });
  }
  return bars;
}

function buildLattice(seed: number): PlatePrimitive[] {
  const step = 16 + (seed % 3) * 4;
  const offset = 12 + ((seed >> 3) % 6);
  const items: PlatePrimitive[] = [];
  const pts = [offset, offset + step, offset + step * 2, offset + step * 3].filter((v) => v <= 78);
  for (const p of pts) {
    items.push({
      tag: 'line',
      attrs: {
        x1: 10,
        y1: p,
        x2: 78,
        y2: p,
        stroke: INK,
        'stroke-opacity': 0.25,
        'stroke-width': 1,
      },
    });
    items.push({
      tag: 'line',
      attrs: {
        x1: p,
        y1: 10,
        x2: p,
        y2: 78,
        stroke: INK,
        'stroke-opacity': 0.25,
        'stroke-width': 1,
      },
    });
  }
  const hotIndex = seed % (pts.length * pts.length);
  pts.forEach((y, ri) =>
    pts.forEach((x, ci) => {
      const hot = ri * pts.length + ci === hotIndex;
      items.push({
        tag: 'circle',
        attrs: { cx: x, cy: y, r: hot ? 4 : 2.2, fill: hot ? ACCENT : INK },
      });
    }),
  );
  return items;
}

function buildLanes(seed: number): PlatePrimitive[] {
  const count = 3 + (seed % 3);
  const rot = ((seed >> 4) % 4) * 90;
  const cx = 14;
  const cy = 74;
  const items: PlatePrimitive[] = [];
  for (let i = 0; i < count; i += 1) {
    const r = 24 + i * 11;
    items.push({
      tag: 'path',
      attrs: {
        d: `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`,
        stroke: i === count - 1 ? ACCENT : INK,
        'stroke-opacity': i === count - 1 ? 1 : 0.75,
        'stroke-width': i === count - 1 ? 2.2 : 1.4,
        transform: rot ? `rotate(${rot} 44 44)` : 'none',
      },
    });
  }
  items.push({
    tag: 'line',
    attrs: {
      x1: 12,
      y1: 14,
      x2: 74,
      y2: 76,
      stroke: ACCENT,
      'stroke-width': 1.2,
      'stroke-dasharray': '3 3',
    },
  });
  return items;
}

function buildProscenium(seed: number): PlatePrimitive[] {
  const folds = 2 + (seed % 2);
  const spread = 12 + ((seed >> 2) % 6);
  const items: PlatePrimitive[] = [
    {
      tag: 'path',
      attrs: { d: 'M 14 76 L 14 28 Q 44 8 74 28 L 74 76', stroke: INK, 'stroke-width': 1.8 },
    },
    {
      tag: 'line',
      attrs: {
        x1: 10,
        y1: 76,
        x2: 78,
        y2: 76,
        stroke: INK,
        'stroke-opacity': 0.35,
        'stroke-width': 1.4,
      },
    },
  ];
  for (let i = 0; i < folds; i += 1) {
    const dx = 20 + i * 7;
    items.push({
      tag: 'path',
      attrs: {
        d: `M ${dx} 22 Q ${dx + 4} 48 ${dx - 3 + spread * 0.15} 75`,
        stroke: ACCENT,
        'stroke-width': 1.5,
      },
    });
    items.push({
      tag: 'path',
      attrs: {
        d: `M ${88 - dx} 22 Q ${88 - dx - 4} 48 ${88 - dx + 3 - spread * 0.15} 75`,
        stroke: ACCENT,
        'stroke-width': 1.5,
      },
    });
  }
  return items;
}

const MOTIFS: Record<
  EventCategory,
  { motif: PlateMotif; build: (seed: number) => PlatePrimitive[] }
> = {
  concert: { motif: 'waveform', build: buildWaveform },
  conference: { motif: 'lattice', build: buildLattice },
  sports: { motif: 'lanes', build: buildLanes },
  theatre: { motif: 'proscenium', build: buildProscenium },
};

function renderAttr({ tag, attrs }: PlatePrimitive): string {
  const serialized = Object.entries(attrs)
    .filter(([, v]) => v !== 'none')
    .map(([k, v]) => `${k}="${String(v)}"`)
    .join(' ');
  return `<${tag} ${serialized} />`;
}

/** Generates a deterministic two-ink decorative poster SVG from event code and category. */
export function generateEventPlate(code: string, category: EventCategory): EventPlateSpec {
  const seed = fnv1aHash(`${category}:${code.trim().toUpperCase()}`);
  const entry = MOTIFS[category];
  const primitives = entry.build(seed);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX}" fill="none">${primitives.map(renderAttr).join('')}</svg>`;
  return { viewBox: VIEWBOX, motif: entry.motif, primitives, svg };
}
