import type { EventCategory } from '../../lib/types';

export interface EventPlateProps {
  code: string;
  category: EventCategory;
  className?: string;
}

/** Compile-only decorative SVG plate component replaced during P5 GREEN. */
export function EventPlate({ code: _code, category: _category, className }: EventPlateProps) {
  return <svg aria-hidden="true" viewBox="0 0 88 88" className={className} />;
}
