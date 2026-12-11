import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { CloseIcon, ICON_DEFAULTS } from '../../components/icons';
import { SplitFlapCounter } from '../../components/SplitFlapCounter';
import { mapApiError } from '../../lib/apiErrors';
import { formatEventParts, formatInr } from '../../lib/format';
import type { BookingDto, EventDto } from '../../lib/types';
import { EventPlate } from '../events/EventPlateSvg';
import { useBookTicketsMutation } from './bookingsApi';
import { TicketStub } from './TicketStub';

export interface BookEventDialogProps {
  event: EventDto | null;
  onClose: () => void;
}

function clampQty(value: number, maxSeats: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(Math.trunc(value), Math.max(1, maxSeats)));
}

/** Accessible Radix booking dialog (bottom sheet on phones) with split-flap counter and printed stub. */
export function BookEventDialog({ event, onClose }: BookEventDialogProps) {
  const [rawQty, setRawQty] = useState(1);
  const [confirmed, setConfirmed] = useState<BookingDto | null>(null);
  const [insufficientError, setInsufficientError] = useState(false);
  const [startedError, setStartedError] = useState(false);
  const [otherError, setOtherError] = useState<{
    message: string;
    requestId: string | null;
  } | null>(null);
  const [bookTickets, { isLoading }] = useBookTicketsMutation();

  const handleClose = () => {
    setRawQty(1);
    setConfirmed(null);
    setInsufficientError(false);
    setStartedError(false);
    setOtherError(null);
    onClose();
  };

  if (!event) {
    return null;
  }

  const maxSeats = event.seatsAvailable;
  const qty = clampQty(rawQty, maxSeats);
  const isStarted = startedError || event.status === 'started';
  const isSoldOut = maxSeats <= 0 || event.status === 'sold_out';
  const parts = formatEventParts(event.startsAt);
  const totalAmount = event.ticketPrice * qty;

  const handleBook = async () => {
    if (isLoading || isStarted || isSoldOut) return;
    setInsufficientError(false);
    setOtherError(null);
    try {
      const booking = await bookTickets({ eventId: event.id, tickets: qty }).unwrap();
      setConfirmed(booking);
    } catch (err) {
      const mapped = mapApiError(err);
      if (mapped.code === 'INSUFFICIENT_SEATS') {
        setInsufficientError(true);
      } else if (mapped.code === 'EVENT_STARTED') {
        setStartedError(true);
      } else {
        setOtherError({ message: mapped.message, requestId: mapped.requestId });
      }
    }
  };

  const buttonLabel = isStarted
    ? 'Already started'
    : isSoldOut
      ? 'Sold out'
      : isLoading
        ? 'Booking...'
        : `Book ${qty} ${qty === 1 ? 'ticket' : 'tickets'}`;

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[92vh] w-full overflow-y-auto rounded-t-dialog border border-border bg-panel p-5 text-ink shadow-dialog sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-dialog sm:p-6">
          <Dialog.Description className="sr-only">
            {confirmed
              ? `Confirmed booking ticket for ${event.name}`
              : `Select ticket quantity for ${event.name}`}
          </Dialog.Description>
          <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
            <Dialog.Title className="font-display text-3xl leading-none font-extrabold text-ink">
              {confirmed ? 'Your ticket' : 'Book tickets'}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="rounded-control border border-border bg-surface p-1.5 text-ink hover:border-ink-muted"
              >
                <CloseIcon {...ICON_DEFAULTS} size={18} />
              </button>
            </Dialog.Close>
          </div>

          {confirmed ? (
            <div className="mt-5 space-y-4">
              <TicketStub
                booking={confirmed}
                category={event.category}
                animatePrint
                showBookingsLink
                onClose={handleClose}
              />
              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-ink hover:border-ink-muted"
              >
                Done
              </button>
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              <div className="flex items-start gap-4">
                <EventPlate
                  code={event.code}
                  category={event.category}
                  className="h-20 w-20 shrink-0 border border-border bg-surface p-1.5 text-ink"
                />
                <div className="min-w-0 space-y-1">
                  <h3 className="font-display text-2xl leading-tight font-bold text-ink">
                    {event.name}
                  </h3>
                  <p className="text-sm text-ink-muted">{event.venue}</p>
                  <p className="text-xs text-ink-muted">
                    {parts.weekday}, {parts.dayNumber} {parts.monthHeading} · {parts.timeLabel}{' '}
                    {parts.zoneLabel}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-control border border-border bg-surface p-3.5">
                <div>
                  <label
                    htmlFor="ticket-qty-input"
                    className="block text-xs font-medium text-ink-muted"
                  >
                    Quantity
                  </label>
                  <div className="mt-1.5 flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease tickets"
                      disabled={qty <= 1 || isLoading || isStarted || isSoldOut}
                      onClick={() => setRawQty(clampQty(qty - 1, maxSeats))}
                      className="h-9 w-9 rounded-control border border-border bg-panel text-base font-medium text-ink disabled:opacity-50"
                    >
                      -
                    </button>
                    <input
                      id="ticket-qty-input"
                      type="number"
                      min={1}
                      max={Math.max(1, maxSeats)}
                      value={qty}
                      autoFocus
                      disabled={isLoading || isStarted || isSoldOut}
                      onChange={(e) => setRawQty(clampQty(Number(e.target.value), maxSeats))}
                      className="h-9 w-16 rounded-control border border-border bg-panel text-center text-sm font-semibold text-ink tabular-nums"
                    />
                    <button
                      type="button"
                      aria-label="Increase tickets"
                      disabled={qty >= maxSeats || isLoading || isStarted || isSoldOut}
                      onClick={() => setRawQty(clampQty(qty + 1, maxSeats))}
                      className="h-9 w-9 rounded-control border border-border bg-panel text-base font-medium text-ink disabled:opacity-50"
                    >
                      +
                    </button>
                  </div>
                </div>

                <SplitFlapCounter count={maxSeats} suffix="seats left" />
              </div>

              {insufficientError ? (
                <p
                  role="alert"
                  className="rounded-control border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
                >
                  {maxSeats > 0
                    ? `Not enough seats. Only ${maxSeats} left now.`
                    : 'Not enough seats. Sold out now.'}
                </p>
              ) : null}

              {isStarted ? (
                <p
                  role="alert"
                  className="rounded-control border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
                >
                  This event has already started. Booking is closed.
                </p>
              ) : null}

              {otherError ? (
                <div
                  role="alert"
                  className="rounded-control border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
                >
                  <p>{otherError.message}</p>
                  {otherError.requestId ? (
                    <p className="mt-1 font-mono text-xs text-ink-muted">
                      Ref: {otherError.requestId}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="flex items-baseline justify-between border-t border-border pt-4">
                <p className="text-xs text-ink-muted">Total = price × tickets. Nothing is added.</p>
                <p className="text-xl font-bold text-ink tabular-nums">{formatInr(totalAmount)}</p>
              </div>

              <button
                type="button"
                disabled={isLoading || isStarted || isSoldOut}
                onClick={() => void handleBook()}
                className="w-full rounded-control bg-accent px-4 py-2.5 text-sm font-medium text-accent-ink transition-transform duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {buttonLabel}
              </button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
