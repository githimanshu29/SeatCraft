export interface EventFilterState {
  name: string;
  venue: string;
  category: string;
  dateFrom: string;
  dateTo: string;
  minPrice: string;
  maxPrice: string;
  past: boolean;
}

export interface EventFiltersBarProps {
  filters: EventFilterState;
  onChange: (next: EventFilterState) => void;
  onClear: () => void;
}

/** Compile-only filter bar stub replaced during P7 GREEN. */
export function EventFiltersBar(_props: EventFiltersBarProps) {
  return null;
}
