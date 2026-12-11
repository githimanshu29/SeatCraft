import { describe, expect, it } from 'vitest';
import { generateEventPlate } from '../src/features/events/eventPlate';
import type { EventCategory } from '../src/lib/types';

describe('generateEventPlate', () => {
  it('is deterministic for identical (code, category) inputs', () => {
    const first = generateEventPlate('MUM-JAZZ-01', 'concert');
    const second = generateEventPlate('MUM-JAZZ-01', 'concert');
    expect(first).toEqual(second);
  });

  it('produces valid flat SVG within two inks and no gradients, blur, or filters', () => {
    const plate = generateEventPlate('BLR-CONF-09', 'conference');
    expect(plate.svg).toMatch(/^<svg[^>]*viewBox="0 0 88 88"[^>]*>.*<\/svg>$/);
    expect(plate.primitives.length).toBeGreaterThanOrEqual(4);
    expect(plate.svg).not.toMatch(/gradient|filter|feGaussianBlur|blur\(/i);

    const parsed = new DOMParser().parseFromString(plate.svg, 'image/svg+xml');
    expect(parsed.querySelector('parsererror')).toBeNull();
    expect(parsed.documentElement.tagName.toLowerCase()).toBe('svg');
  });

  it('varies geometry deterministically across different event codes in the same category', () => {
    const a = generateEventPlate('SHOW-ALPHA-01', 'concert');
    const b = generateEventPlate('SHOW-BRAVO-99', 'concert');
    expect(a.svg).not.toBe(b.svg);
  });

  it('maps each category to its distinct motif family', () => {
    const categories: EventCategory[] = ['concert', 'conference', 'sports', 'theatre'];
    const plates = categories.map((cat) => generateEventPlate('DEMO-CODE-1', cat));
    const motifs = plates.map((p) => p.motif);
    expect(motifs).toEqual(['waveform', 'lattice', 'lanes', 'proscenium']);
    expect(new Set(plates.map((p) => p.svg)).size).toBe(4);
  });
});
