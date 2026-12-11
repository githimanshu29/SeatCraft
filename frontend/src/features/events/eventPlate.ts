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

/** Compile-only event poster plate stub replaced during P5 GREEN. */
export function generateEventPlate(_code: string, _category: EventCategory): EventPlateSpec {
  return {
    viewBox: '0 0 88 88',
    motif: 'waveform',
    primitives: [],
    svg: '',
  };
}
