import * as Switch from '@radix-ui/react-switch';
import { useId, useState } from 'react';
import type { EventCategory } from '../../lib/types';
import { type EventFilterState } from './eventFilters';

export interface EventFiltersBarProps {
  filters: EventFilterState;
  rangeError: string | null;
  hasActiveFilters: boolean;
  onTextChange: (patch: Partial<EventFilterState>) => void;
  onImmediateChange: (patch: Partial<EventFilterState>) => void;
  onClear: () => void;
}

const inputCls =
  'w-full rounded-control border border-border bg-surface px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent';

/** Non-sticky compact search and filter bar collapsing on mobile below 640px. */
export function EventFiltersBar({
  filters,
  rangeError,
  hasActiveFilters,
  onTextChange,
  onImmediateChange,
  onClear,
}: EventFiltersBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const baseId = useId();
  const activeCount = [
    filters.name,
    filters.venue,
    filters.category,
    filters.dateFrom,
    filters.dateTo,
    filters.minPrice,
    filters.maxPrice,
    filters.past ? '1' : '',
  ].filter(Boolean).length;

  return (
    <section
      aria-label="Search and filter events"
      className="rounded-dialog border border-border bg-panel p-4"
    >
      <div className="flex items-center justify-between gap-3 sm:hidden">
        <button
          type="button"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-control border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink"
        >
          {activeCount > 0 ? `Filters (${activeCount})` : 'Filters'}
        </button>
      </div>

      <div
        className={`${mobileOpen ? 'mt-4 grid' : 'hidden sm:grid'} grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4`}
      >
        <div>
          <label
            htmlFor={`${baseId}-name`}
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            Event name
          </label>
          <input
            id={`${baseId}-name`}
            type="search"
            value={filters.name}
            onChange={(e) => onTextChange({ name: e.target.value })}
            placeholder="Search shows..."
            className={inputCls}
          />
        </div>

        <div>
          <label
            htmlFor={`${baseId}-venue`}
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            Venue
          </label>
          <input
            id={`${baseId}-venue`}
            type="search"
            value={filters.venue}
            onChange={(e) => onTextChange({ venue: e.target.value })}
            placeholder="Hall or city"
            className={inputCls}
          />
        </div>

        <div>
          <label
            htmlFor={`${baseId}-cat`}
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            Category
          </label>
          <select
            id={`${baseId}-cat`}
            value={filters.category}
            onChange={(e) => onImmediateChange({ category: e.target.value as '' | EventCategory })}
            className={inputCls}
          >
            <option value="">All categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor={`${baseId}-minp`}
              className="mb-1 block text-xs font-medium text-ink-muted"
            >
              Min price
            </label>
            <input
              id={`${baseId}-minp`}
              type="number"
              min={0}
              step="any"
              value={filters.minPrice}
              onChange={(e) => onTextChange({ minPrice: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label
              htmlFor={`${baseId}-maxp`}
              className="mb-1 block text-xs font-medium text-ink-muted"
            >
              Max price
            </label>
            <input
              id={`${baseId}-maxp`}
              type="number"
              min={0}
              step="any"
              value={filters.maxPrice}
              onChange={(e) => onTextChange({ maxPrice: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={`${baseId}-from`}
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            From date
          </label>
          <input
            id={`${baseId}-from`}
            type="date"
            value={filters.dateFrom}
            onChange={(e) => onImmediateChange({ dateFrom: e.target.value })}
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor={`${baseId}-to`} className="mb-1 block text-xs font-medium text-ink-muted">
            To date
          </label>
          <input
            id={`${baseId}-to`}
            type="date"
            value={filters.dateTo}
            onChange={(e) => onImmediateChange({ dateTo: e.target.value })}
            className={inputCls}
          />
        </div>

        <div className="flex items-end justify-between gap-3 sm:col-span-2">
          <div className="flex items-center gap-2.5 py-1.5">
            <Switch.Root
              id={`${baseId}-past`}
              checked={filters.past}
              onCheckedChange={(checked) => onImmediateChange({ past: checked })}
              className="relative h-6 w-10 cursor-pointer rounded-full border border-border bg-surface transition-colors data-[state=checked]:border-accent data-[state=checked]:bg-accent"
            >
              <Switch.Thumb className="block h-4 w-4 translate-x-1 rounded-full bg-ink transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-accent-ink" />
            </Switch.Root>
            <label
              htmlFor={`${baseId}-past`}
              className="cursor-pointer text-sm font-medium text-ink"
            >
              Past events
            </label>
          </div>

          <button
            type="button"
            onClick={onClear}
            disabled={!hasActiveFilters}
            className="rounded-control border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:border-ink-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear filters
          </button>
        </div>
      </div>

      {rangeError ? (
        <p role="alert" className="mt-2.5 text-xs text-danger">
          {rangeError}
        </p>
      ) : null}
    </section>
  );
}
