import { zodResolver } from '@hookform/resolvers/zod';
import * as Tabs from '@radix-ui/react-tabs';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { mapApiError } from '../../lib/apiErrors';
import { formatEventParts, formatInr, formatSeatsState } from '../../lib/format';
import type { EventDto } from '../../lib/types';
import { useCreateEventMutation, useGetUpcomingEventsQuery } from '../events/eventsApi';
import {
  applyEventServerError,
  createEventFormSchema,
  toCreatePayload,
  type CreateEventFormValues,
} from './adminEventSchemas';
import { AddSeatsDialog } from './AddSeatsDialog';
import { DeleteEventDialog } from './DeleteEventDialog';
import { EditEventDialog } from './EditEventDialog';
import { EventFormFields } from './EventFormFields';

const CREATE_FIELDS = [
  'code',
  'name',
  'venue',
  'category',
  'startsAt',
  'ticketPrice',
  'seatsAvailable',
] as const;

const DEFAULT_CREATE: CreateEventFormValues = {
  code: '',
  name: '',
  venue: '',
  category: 'concert',
  startsAt: '',
  ticketPrice: '',
  seatsAvailable: '',
};

/** Admin console featuring Radix Events & Add event tabs, responsive table, and partial edit flow. */
export function AdminPage() {
  const [tab, setTab] = useState<'events' | 'add'>('events');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<EventDto | null>(null);
  const [addingSeatsFor, setAddingSeatsFor] = useState<EventDto | null>(null);
  const [deleting, setDeleting] = useState<EventDto | null>(null);
  const [createBanner, setCreateBanner] = useState<{
    message: string;
    requestId: string | null;
  } | null>(null);

  const { data, error, isLoading, isFetching, refetch } = useGetUpcomingEventsQuery({
    page,
    pageSize: 12,
  });
  const [createEvent, { isLoading: isCreating }] = useCreateEventMutation();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<CreateEventFormValues>({
    resolver: zodResolver(createEventFormSchema),
    defaultValues: DEFAULT_CREATE,
  });

  const events = data?.data ?? [];
  const total = data?.total ?? 0;
  const listError = error ? mapApiError(error) : null;

  const onCreate = async (values: CreateEventFormValues) => {
    setCreateBanner(null);
    try {
      await createEvent(toCreatePayload(values)).unwrap();
      reset(DEFAULT_CREATE);
      setPage(1);
      setTab('events');
    } catch (err) {
      applyEventServerError(err, CREATE_FIELDS, setError, setCreateBanner);
    }
  };

  return (
    <section aria-labelledby="admin-heading" className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
        <div>
          <h1
            id="admin-heading"
            className="font-display text-4xl leading-none font-extrabold tracking-tight text-ink"
          >
            Admin console
          </h1>
          <p className="mt-1 text-sm text-ink-muted">Manage programme entries and capacities.</p>
        </div>
        {tab === 'events' && !isLoading && !listError && total > 0 ? (
          <p className="text-sm text-ink-muted tabular-nums">
            {events.length} of {total} events
          </p>
        ) : null}
      </header>

      <Tabs.Root value={tab} onValueChange={(v) => setTab(v as 'events' | 'add')}>
        <Tabs.List className="inline-flex rounded-control border border-border bg-panel p-1">
          <Tabs.Trigger
            value="events"
            className="rounded-control px-4 py-1.5 text-sm font-medium text-ink-muted data-[state=active]:bg-ink data-[state=active]:text-panel"
          >
            Events
          </Tabs.Trigger>
          <Tabs.Trigger
            value="add"
            className="rounded-control px-4 py-1.5 text-sm font-medium text-ink-muted data-[state=active]:bg-ink data-[state=active]:text-panel"
          >
            Add event
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="events" className="mt-6 space-y-4">
          {isLoading ? (
            <div aria-busy="true" aria-label="Loading admin events" className="space-y-3">
              {[0, 1, 2].map((n) => (
                <div
                  key={n}
                  className="h-14 animate-pulse rounded-control border border-border bg-panel"
                />
              ))}
            </div>
          ) : null}

          {listError ? (
            <div
              role="alert"
              className="space-y-2 rounded-control border border-danger/40 bg-panel p-4 text-sm text-ink"
            >
              <p>{listError.message}</p>
              {listError.requestId ? (
                <p className="font-mono text-xs text-ink-muted">Ref {listError.requestId}</p>
              ) : null}
              <button
                type="button"
                onClick={() => void refetch()}
                className="rounded-control border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink"
              >
                Retry
              </button>
            </div>
          ) : null}

          {!isLoading && !listError && events.length === 0 ? (
            <div className="rounded-dialog border border-border bg-panel p-6 text-sm text-ink-muted">
              No upcoming events scheduled. Switch to Add event to create one.
            </div>
          ) : null}

          {!isLoading && !listError && events.length > 0 ? (
            <>
              <div className="hidden overflow-x-auto rounded-dialog border border-border bg-panel md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-border bg-surface text-xs text-ink-muted">
                    <tr>
                      <th className="px-4 py-3 font-medium">Code</th>
                      <th className="px-4 py-3 font-medium">Event</th>
                      <th className="px-4 py-3 font-medium">Category</th>
                      <th className="px-4 py-3 font-medium">Starts</th>
                      <th className="px-4 py-3 font-medium text-right">Price</th>
                      <th className="px-4 py-3 font-medium text-right">Seats</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {events.map((ev) => {
                      const parts = formatEventParts(ev.startsAt);
                      const seats = formatSeatsState(ev);
                      return (
                        <tr key={ev.id} className="hover:bg-surface/50">
                          <td className="px-4 py-3 font-mono text-xs whitespace-nowrap text-ink">
                            {ev.code}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-display text-lg leading-tight font-bold text-ink">
                              {ev.name}
                            </p>
                            <p className="text-xs text-ink-muted">{ev.venue}</p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap capitalize text-ink-muted">
                            {ev.category}
                          </td>
                          <td className="px-4 py-3 text-xs whitespace-nowrap text-ink-muted">
                            {parts.dayNumber} {parts.monthHeading} · {parts.timeLabel}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums text-ink">
                            {formatInr(ev.ticketPrice)}
                          </td>
                          <td
                            className={`px-4 py-3 text-right whitespace-nowrap tabular-nums ${
                              seats.tone === 'brass' ? 'font-medium text-brass' : 'text-ink-muted'
                            }`}
                          >
                            {seats.text}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setAddingSeatsFor(ev)}
                                className="whitespace-nowrap rounded-control border border-border bg-surface px-3 py-1 text-xs font-medium text-ink hover:border-ink-muted"
                              >
                                Add seats
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditing(ev)}
                                className="whitespace-nowrap rounded-control border border-border bg-surface px-3 py-1 text-xs font-medium text-ink hover:border-ink-muted"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(ev)}
                                className="whitespace-nowrap rounded-control border border-danger/40 bg-panel px-3 py-1 text-xs font-medium text-danger hover:border-danger"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="space-y-3 md:hidden">
                {events.map((ev) => {
                  const parts = formatEventParts(ev.startsAt);
                  const seats = formatSeatsState(ev);
                  return (
                    <li
                      key={ev.id}
                      className="space-y-2 rounded-dialog border border-border bg-panel p-4"
                    >
                      <div className="flex flex-col gap-3">
                        <div className="min-w-0">
                          <span className="font-mono text-xs text-ink-muted">{ev.code}</span>
                          <h2 className="font-display text-xl leading-tight font-bold text-ink">
                            {ev.name}
                          </h2>
                          <p className="text-xs text-ink-muted">{ev.venue}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setAddingSeatsFor(ev)}
                            className="min-h-[44px] rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink"
                          >
                            Add seats
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing(ev)}
                            className="min-h-[44px] rounded-control border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(ev)}
                            className="min-h-[44px] rounded-control border border-danger/40 bg-panel px-3 py-1.5 text-xs font-medium text-danger"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-xs text-ink-muted tabular-nums">
                        <span>
                          {ev.category} · {parts.dayNumber} {parts.monthHeading} · {parts.timeLabel}
                        </span>
                        <span className={seats.tone === 'brass' ? 'font-medium text-brass' : ''}>
                          {formatInr(ev.ticketPrice)} · {seats.text}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {events.length < total ? (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={isFetching}
                    className="rounded-control border border-border bg-panel px-5 py-2 text-sm font-medium text-ink hover:border-ink-muted disabled:opacity-50"
                  >
                    {isFetching ? 'Loading...' : 'Show more'}
                  </button>
                </div>
              ) : null}
            </>
          ) : null}
        </Tabs.Content>

        <Tabs.Content value="add" className="mt-6">
          <form
            noValidate
            onSubmit={(e) => void handleSubmit(onCreate)(e)}
            className="max-w-2xl space-y-5 rounded-dialog border border-border bg-panel p-6"
          >
            <EventFormFields register={register} errors={errors} includeSeats />
            {createBanner ? (
              <div
                role="alert"
                className="rounded-control border border-danger/40 bg-panel p-3 text-sm text-danger"
              >
                <p>{createBanner.message}</p>
                {createBanner.requestId ? (
                  <p className="mt-1 font-mono text-xs text-ink-muted">
                    Ref {createBanner.requestId}
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isCreating}
                className="rounded-control bg-accent px-5 py-2.5 text-sm font-medium text-panel disabled:opacity-50"
              >
                {isCreating ? 'Adding event...' : 'Add event'}
              </button>
            </div>
          </form>
        </Tabs.Content>
      </Tabs.Root>

      <EditEventDialog event={editing} onClose={() => setEditing(null)} />
      <AddSeatsDialog event={addingSeatsFor} onClose={() => setAddingSeatsFor(null)} />
      <DeleteEventDialog event={deleting} onClose={() => setDeleting(null)} />
    </section>
  );
}
