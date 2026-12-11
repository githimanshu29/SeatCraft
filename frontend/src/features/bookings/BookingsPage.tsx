import { useState } from 'react';
import { Link } from 'react-router';
import { mapApiError } from '../../lib/apiErrors';
import type { BookingDto } from '../../lib/types';
import { useCancelBookingMutation, useGetMyBookingsQuery } from './bookingsApi';
import { CancelBookingDialog } from './CancelBookingDialog';
import { TicketStub } from './TicketStub';

function BookingsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading bookings" className="space-y-4">
      {[0, 1, 2].map((n) => (
        <div
          key={n}
          className="h-36 animate-pulse rounded-dialog border border-border bg-panel p-5"
        />
      ))}
    </div>
  );
}

/** Authenticated My bookings view listing newest-first stubs with explicit cancel flow. */
export function BookingsPage() {
  const [page, setPage] = useState(1);
  const [confirmTarget, setConfirmTarget] = useState<BookingDto | null>(null);
  const [tearingIds, setTearingIds] = useState<string[]>([]);
  const { data, error, isLoading, isFetching, refetch } = useGetMyBookingsQuery({
    page,
    pageSize: 12,
  });
  const [cancelBooking, { isLoading: isCancelling, error: cancelError, reset: resetCancel }] =
    useCancelBookingMutation();

  const bookings = data?.data ?? [];
  const total = data?.total ?? 0;
  const mappedError = error ? mapApiError(error) : null;

  const handleOpenCancel = (booking: BookingDto) => {
    resetCancel();
    setConfirmTarget(booking);
  };

  const handleConfirmCancel = async () => {
    if (!confirmTarget || isCancelling) return;
    const id = confirmTarget.id;
    try {
      await cancelBooking({ bookingId: id }).unwrap();
      setTearingIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      setConfirmTarget(null);
    } catch {
      // Displayed inside CancelBookingDialog via cancelError.
    }
  };

  return (
    <section aria-labelledby="bookings-heading" className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
        <h1
          id="bookings-heading"
          className="font-display text-4xl leading-none font-extrabold tracking-tight text-ink"
        >
          My bookings
        </h1>
        {!isLoading && !mappedError && total > 0 ? (
          <p className="text-sm text-ink-muted tabular-nums">
            {bookings.length} of {total} bookings
          </p>
        ) : null}
      </header>

      {isLoading ? <BookingsSkeleton /> : null}

      {mappedError ? (
        <div
          role="alert"
          className="space-y-3 rounded-control border border-danger/40 bg-panel p-4 text-sm text-ink"
        >
          <p>{mappedError.message}</p>
          {mappedError.requestId ? (
            <p className="font-mono text-xs text-ink-muted">Ref {mappedError.requestId}</p>
          ) : null}
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-control border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:border-ink-muted"
          >
            Retry
          </button>
        </div>
      ) : null}

      {!isLoading && !mappedError && bookings.length === 0 ? (
        <div className="space-y-3 rounded-dialog border border-border bg-panel p-6 text-sm text-ink-muted">
          <p>You have not booked any seats yet.</p>
          <Link
            to="/events"
            viewTransition
            className="inline-block rounded-control bg-accent px-4 py-2 text-sm font-medium text-panel"
          >
            Browse events
          </Link>
        </div>
      ) : null}

      {!isLoading && !mappedError && bookings.length > 0 ? (
        <>
          <ul className="space-y-4">
            {bookings.map((booking) => (
              <li key={booking.id}>
                <TicketStub
                  booking={booking}
                  headingAs="h2"
                  animateTear={tearingIds.includes(booking.id)}
                  onCancelClick={booking.canCancel ? () => handleOpenCancel(booking) : undefined}
                />
              </li>
            ))}
          </ul>

          {bookings.length < total ? (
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

      <CancelBookingDialog
        booking={confirmTarget}
        error={cancelError}
        isSubmitting={isCancelling}
        onConfirm={() => void handleConfirmCancel()}
        onClose={() => setConfirmTarget(null)}
      />
    </section>
  );
}
