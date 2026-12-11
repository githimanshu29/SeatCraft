import { useEffect, useMemo, useRef, useState } from 'react';
import { useInRouterContext, useSearchParams } from 'react-router';
import { mapApiError } from '../../lib/apiErrors';
import { formatEventParts, formatInr, formatSeatsState } from '../../lib/format';
import type { EventDto } from '../../lib/types';
import { BookEventDialog } from '../bookings/BookEventDialog';
import {
  buildEventsQueryArgs,
  EMPTY_FILTERS,
  filtersToSearchParams,
  parseFiltersFromParams,
  validateFilterRanges,
  type EventFilterState,
} from './eventFilters';
import { EventFiltersBar } from './EventFiltersBar';
import { EventPlate } from './EventPlateSvg';
import { useGetUpcomingEventsQuery } from './eventsApi';

function groupByMonth(events: EventDto[]) {
  const groups: Array<{ key: string; heading: string; items: EventDto[] }> = [];
  for (const ev of events) {
    const parts = formatEventParts(ev.startsAt);
    const last = groups[groups.length - 1];
    if (last && last.key === parts.monthKey) {
      last.items.push(ev);
    } else {
      groups.push({ key: parts.monthKey, heading: parts.monthHeading, items: [ev] });
    }
  }
  return groups;
}

function EventProgrammeSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading events"
      className="divide-y divide-border border-y border-border"
    >
      {[0, 1, 2].map((n) => (
        <div
          key={n}
          className="grid grid-cols-[3.25rem_1fr] items-center gap-4 py-4 sm:grid-cols-[4rem_88px_1fr_auto]"
        >
          <div className="h-10 w-10 animate-pulse rounded-control bg-border/60" />
          <div className="hidden h-[88px] w-[88px] animate-pulse border border-border bg-panel sm:block" />
          <div className="space-y-2">
            <div className="h-5 w-3/5 animate-pulse rounded-control bg-border/60" />
            <div className="h-3.5 w-2/5 animate-pulse rounded-control bg-border/50" />
          </div>
          <div className="h-9 w-20 animate-pulse rounded-control bg-border/60" />
        </div>
      ))}
    </div>
  );
}

interface ProgrammeContentProps {
  committed: EventFilterState;
  onCommit: (next: EventFilterState) => void;
}

function EventsProgrammeContent({ committed, onCommit }: ProgrammeContentProps) {
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<EventFilterState>(committed);
  const [bookingEvent, setBookingEvent] = useState<EventDto | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    },
    [],
  );

  const rangeError = validateFilterRanges(draft);
  const { args, hasFilters } = useMemo(
    () => buildEventsQueryArgs(committed, page, 12),
    [committed, page],
  );
  const { data, error, isLoading, isFetching, refetch } = useGetUpcomingEventsQuery(args, {
    skip: Boolean(rangeError),
  });

  const handleTextChange = (patch: Partial<EventFilterState>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (validateFilterRanges(next)) return;
    debounceRef.current = setTimeout(() => {
      setPage(1);
      onCommit(next);
    }, 300);
  };

  const handleImmediateChange = (patch: Partial<EventFilterState>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (validateFilterRanges(next)) return;
    setPage(1);
    onCommit(next);
  };

  const handleClear = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setDraft(EMPTY_FILTERS);
    setPage(1);
    onCommit(EMPTY_FILTERS);
  };

  const events = useMemo(() => data?.data ?? [], [data]);
  const total = data?.total ?? 0;
  const groups = useMemo(() => groupByMonth(events), [events]);
  const mappedError = error ? mapApiError(error) : null;

  return (
    <section aria-labelledby="events-heading" className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
        <h1
          id="events-heading"
          className="font-display text-4xl leading-none font-extrabold tracking-tight text-ink"
        >
          Upcoming events
        </h1>
        {!isLoading && !mappedError && total > 0 ? (
          <p className="text-sm text-ink-muted tabular-nums">
            {events.length} of {total} events
          </p>
        ) : null}
      </header>

      <EventFiltersBar
        filters={draft}
        rangeError={rangeError}
        hasActiveFilters={hasFilters}
        onTextChange={handleTextChange}
        onImmediateChange={handleImmediateChange}
        onClear={handleClear}
      />

      {isLoading && events.length === 0 ? <EventProgrammeSkeleton /> : null}

      {mappedError && events.length === 0 ? (
        <div
          role="alert"
          className="space-y-3 rounded-dialog border border-danger/40 bg-danger/10 p-4 text-sm text-danger"
        >
          <p>{mappedError.message}</p>
          {mappedError.requestId ? (
            <p className="font-mono text-xs text-ink-muted">Ref: {mappedError.requestId}</p>
          ) : null}
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-control border border-border bg-panel px-3 py-1.5 text-sm font-medium text-ink hover:border-ink-muted"
          >
            Try again
          </button>
        </div>
      ) : null}

      {!isLoading && !mappedError && !rangeError && events.length === 0 ? (
        <p className="rounded-dialog border border-border bg-panel p-6 text-sm text-ink-muted">
          {hasFilters
            ? 'No events match these filters. Use Clear filters above to view the full schedule.'
            : 'No upcoming events on the schedule.'}
        </p>
      ) : null}

      {groups.map((group) => (
        <section key={group.key} aria-label={group.heading} className="space-y-1">
          <h2 className="sticky top-0 z-10 border-b border-border bg-surface py-2 text-sm font-semibold text-ink">
            {group.heading}
          </h2>
          <div className="divide-y divide-border border-b border-border">
            {group.items.map((ev) => {
              const parts = formatEventParts(ev.startsAt);
              const seat = formatSeatsState(ev);
              const disabledReason = ev.status === 'started' ? 'Already started' : 'Sold out';
              return (
                <article
                  key={ev.id}
                  className="grid grid-cols-[3.25rem_1fr] items-center gap-x-3 gap-y-2 py-4 transition-colors duration-150 hover:bg-panel/60 sm:grid-cols-[4rem_88px_1fr_auto] sm:gap-x-5"
                >
                  <div>
                    <div className="font-display text-4xl leading-none font-extrabold text-ink tabular-nums">
                      {parts.dayNumber}
                    </div>
                    <div className="mt-1 text-xs text-ink-muted">{parts.weekday}</div>
                  </div>
                  <EventPlate
                    code={ev.code}
                    category={ev.category}
                    className="hidden h-[88px] w-[88px] border border-border bg-panel p-1.5 text-ink sm:block"
                  />
                  <div className="min-w-0">
                    <h3 className="font-display text-2xl leading-tight font-bold text-ink break-words">
                      {ev.name}
                    </h3>
                    <p className="mt-0.5 text-sm text-ink-muted">{ev.venue}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {ev.category}, {parts.timeLabel}
                    </p>
                  </div>
                  <div className="col-span-2 flex flex-col gap-2.5 pt-1 sm:col-span-1 sm:items-end sm:gap-2 sm:pt-0">
                    <div className="flex items-baseline justify-between gap-4 sm:block sm:text-right">
                      <div className="text-sm font-semibold text-ink tabular-nums">
                        {formatInr(ev.ticketPrice)}
                      </div>
                      <div
                        className={`text-xs tabular-nums ${seat.tone === 'brass' ? 'font-medium text-brass' : 'text-ink-muted'}`}
                      >
                        {seat.text}
                      </div>
                    </div>
                    {ev.bookable ? (
                      <button
                        type="button"
                        onClick={() => setBookingEvent(ev)}
                        className="w-full rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition-transform duration-150 active:scale-[0.98] sm:w-auto"
                      >
                        Book
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="w-full cursor-not-allowed rounded-control border border-border bg-panel px-3.5 py-2 text-sm font-medium text-ink-muted opacity-70 sm:w-auto"
                      >
                        {disabledReason}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}

      {events.length > 0 && events.length < total ? (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            disabled={isFetching}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-control border border-border bg-panel px-5 py-2.5 text-sm font-medium text-ink transition-colors duration-150 hover:border-ink-muted disabled:opacity-60"
          >
            {isFetching ? 'Loading more...' : 'Show more'}
          </button>
        </div>
      ) : null}

      <BookEventDialog
        event={
          bookingEvent ? (events.find((ev) => ev.id === bookingEvent.id) ?? bookingEvent) : null
        }
        onClose={() => setBookingEvent(null)}
      />
    </section>
  );
}

function EventsPageWithRouter() {
  const [searchParams, setSearchParams] = useSearchParams();
  const committed = useMemo(() => parseFiltersFromParams(searchParams), [searchParams]);
  return (
    <EventsProgrammeContent
      committed={committed}
      onCommit={(next) => setSearchParams(filtersToSearchParams(next), { replace: true })}
    />
  );
}

function EventsPageLocal() {
  const [committed, setCommitted] = useState<EventFilterState>(EMPTY_FILTERS);
  return <EventsProgrammeContent committed={committed} onCommit={setCommitted} />;
}

/** Upcoming & searchable events programme with URL query-string state. */
export function EventsPage() {
  const inRouter = useInRouterContext();
  return inRouter ? <EventsPageWithRouter /> : <EventsPageLocal />;
}
