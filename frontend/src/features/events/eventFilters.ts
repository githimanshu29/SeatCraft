import type { EventCategory } from '../../lib/types';

export interface EventFilterState {
  name: string;
  venue: string;
  category: '' | EventCategory;
  dateFrom: string;
  dateTo: string;
  minPrice: string;
  maxPrice: string;
  past: boolean;
}

export interface EventsSearchQueryArgs {
  page?: number;
  pageSize?: number;
  name?: string;
  venue?: string;
  category?: EventCategory;
  minPrice?: number;
  maxPrice?: number;
  dateFrom?: string;
  dateTo?: string;
}

export const EMPTY_FILTERS: EventFilterState = {
  name: '',
  venue: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  minPrice: '',
  maxPrice: '',
  past: false,
};

const CATEGORIES: readonly EventCategory[] = ['concert', 'conference', 'sports', 'theatre'];

function isCategory(value: string | null): value is EventCategory {
  return value !== null && (CATEGORIES as readonly string[]).includes(value);
}

/** Parses EventFilterState safely from URLSearchParams. */
export function parseFiltersFromParams(params: URLSearchParams): EventFilterState {
  const cat = params.get('category');
  return {
    name: params.get('name') ?? '',
    venue: params.get('venue') ?? '',
    category: isCategory(cat) ? cat : '',
    dateFrom: params.get('dateFrom') ?? '',
    dateTo: params.get('dateTo') ?? '',
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
    past: params.get('past') === '1',
  };
}

/** Serializes active filters into URLSearchParams for shareable browser URLs. */
export function filtersToSearchParams(filters: EventFilterState): URLSearchParams {
  const sp = new URLSearchParams();
  if (filters.name.trim()) sp.set('name', filters.name.trim());
  if (filters.venue.trim()) sp.set('venue', filters.venue.trim());
  if (filters.category) sp.set('category', filters.category);
  if (filters.dateFrom) sp.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) sp.set('dateTo', filters.dateTo);
  if (filters.minPrice.trim()) sp.set('minPrice', filters.minPrice.trim());
  if (filters.maxPrice.trim()) sp.set('maxPrice', filters.maxPrice.trim());
  if (filters.past) sp.set('past', '1');
  return sp;
}

/** Validates numeric price bounds and calendar date order before querying the API. */
export function validateFilterRanges(filters: EventFilterState): string | null {
  const minStr = filters.minPrice.trim();
  const maxStr = filters.maxPrice.trim();
  if (minStr && maxStr) {
    const min = Number(minStr);
    const max = Number(maxStr);
    if (Number.isFinite(min) && Number.isFinite(max) && min > max) {
      return 'Min price must not exceed max price.';
    }
  }
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    return 'From date must not be after To date.';
  }
  return null;
}

function localDayBoundaryIso(yyyyMmDd: string, endOfDay: boolean): string | undefined {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  if (!y || !m || !d) return undefined;
  const date = endOfDay
    ? new Date(y, m - 1, d, 23, 59, 59, 999)
    : new Date(y, m - 1, d, 0, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

/** Converts UI filter state into backend /api/events or /api/events/search query parameters. */
export function buildEventsQueryArgs(
  filters: EventFilterState,
  page: number,
  pageSize = 12,
): { args: EventsSearchQueryArgs; hasFilters: boolean } {
  const name = filters.name.trim() || undefined;
  const venue = filters.venue.trim() || undefined;
  const category = filters.category || undefined;
  const minNum = filters.minPrice.trim() ? Number(filters.minPrice.trim()) : undefined;
  const maxNum = filters.maxPrice.trim() ? Number(filters.maxPrice.trim()) : undefined;
  const minPrice =
    minNum !== undefined && Number.isFinite(minNum) && minNum >= 0 ? minNum : undefined;
  const maxPrice =
    maxNum !== undefined && Number.isFinite(maxNum) && maxNum >= 0 ? maxNum : undefined;
  const dateFrom = filters.dateFrom
    ? localDayBoundaryIso(filters.dateFrom, false)
    : filters.past
      ? '1970-01-01T00:00:00.000Z'
      : undefined;
  const dateTo = filters.dateTo ? localDayBoundaryIso(filters.dateTo, true) : undefined;

  const hasFilters = Boolean(
    name ||
    venue ||
    category ||
    minPrice !== undefined ||
    maxPrice !== undefined ||
    dateFrom ||
    dateTo,
  );

  return {
    hasFilters,
    args: { page, pageSize, name, venue, category, minPrice, maxPrice, dateFrom, dateTo },
  };
}
