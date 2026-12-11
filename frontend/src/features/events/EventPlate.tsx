import { useMemo } from 'react';
import type { EventCategory } from '../../lib/types';
import { generateEventPlate, type PlatePrimitive } from './eventPlate';

export interface EventPlateProps {
  code: string;
  category: EventCategory;
  className?: string;
}

function toReactAttrs(attrs: Record<string, string | number>): Record<string, string | number> {
  const mapped: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'stroke-width') mapped.strokeWidth = v;
    else if (k === 'stroke-opacity') mapped.strokeOpacity = v;
    else if (k === 'stroke-dasharray') mapped.strokeDasharray = v;
    else if (k === 'fill-opacity') mapped.fillOpacity = v;
    else mapped[k] = v;
  }
  return mapped;
}

function renderPrimitive(item: PlatePrimitive, idx: number) {
  const props = toReactAttrs(item.attrs);
  if (item.tag === 'rect') return <rect key={idx} {...props} />;
  if (item.tag === 'circle') return <circle key={idx} {...props} />;
  if (item.tag === 'line') return <line key={idx} {...props} />;
  return <path key={idx} {...props} />;
}

/** Renders the deterministic decorative SVG plate for an event card/row/dialog without raw HTML injection. */
export function EventPlate({ code, category, className }: EventPlateProps) {
  const spec = useMemo(() => generateEventPlate(code, category), [code, category]);
  return (
    <svg
      aria-hidden="true"
      data-motif={spec.motif}
      viewBox={spec.viewBox}
      fill="none"
      className={className}
    >
      {spec.primitives.map(renderPrimitive)}
    </svg>
  );
}
