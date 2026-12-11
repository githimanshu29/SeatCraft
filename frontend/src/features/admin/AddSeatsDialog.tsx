import * as Dialog from '@radix-ui/react-dialog';
import { useId, useState } from 'react';
import { CloseIcon, ICON_DEFAULTS } from '../../components/icons';
import { SplitFlapCounter } from '../../components/SplitFlapCounter';
import { mapApiError } from '../../lib/apiErrors';
import type { EventDto } from '../../lib/types';
import { useAddSeatsMutation } from '../events/eventsApi';

const MAX_ADD_SEATS = 100_000;

function parseSeatsInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  if (!Number.isSafeInteger(n) || n < 1 || n > MAX_ADD_SEATS) return null;
  return n;
}

function AddSeatsForm({ event, onClose }: { event: EventDto; onClose: () => void }) {
  const inputId = useId();
  const errorId = useId();
  const [rawSeats, setRawSeats] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<EventDto | null>(null);
  const [serverError, setServerError] = useState<{
    message: string;
    requestId: string | null;
  } | null>(null);
  const [addSeats, { isLoading }] = useAddSeatsMutation();

  const parsedSeats = parseSeatsInput(rawSeats);
  const activeCount = confirmed ? confirmed.seatsAvailable : event.seatsAvailable;
  const projectedTotal = parsedSeats !== null ? event.seatsAvailable + parsedSeats : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || confirmed) return;
    if (parsedSeats === null) {
      setFieldError('Enter a whole number between 1 and 100,000.');
      return;
    }
    setFieldError(null);
    setServerError(null);
    try {
      const updated = await addSeats({ id: event.id, seats: parsedSeats }).unwrap();
      setConfirmed(updated);
    } catch (err) {
      const mapped = mapApiError(err);
      if (mapped.fieldErrors.seats) {
        setFieldError(mapped.fieldErrors.seats);
      } else {
        setServerError({ message: mapped.message, requestId: mapped.requestId });
      }
    }
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-border bg-surface p-3">
        <div>
          <p className="text-xs text-ink-muted">{confirmed ? 'Updated seats' : 'Current seats'}</p>
          <p className="font-mono text-xs text-ink">{event.code}</p>
        </div>
        <SplitFlapCounter count={activeCount} suffix="seats" />
      </div>

      {confirmed ? (
        <div className="space-y-4">
          <p className="text-sm text-moss">
            Seats added. {confirmed.name} now has {confirmed.seatsAvailable} seats.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-control border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:border-ink-muted"
          >
            Done
          </button>
        </div>
      ) : (
        <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor={inputId} className="block text-sm font-medium text-ink">
              Seats to add
            </label>
            <input
              id={inputId}
              type="text"
              inputMode="numeric"
              value={rawSeats}
              onChange={(e) => {
                setRawSeats(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              aria-invalid={fieldError ? 'true' : undefined}
              aria-describedby={fieldError ? errorId : undefined}
              placeholder="50"
              className="w-full rounded-control border border-border bg-panel px-3 py-2 text-sm text-ink tabular-nums focus:border-accent"
            />
            {fieldError ? (
              <p id={errorId} role="alert" className="text-xs text-danger">
                {fieldError}
              </p>
            ) : null}
          </div>

          {projectedTotal !== null ? (
            <p className="text-sm text-ink-muted tabular-nums">
              New total before confirming:{' '}
              <span className="font-semibold text-ink">{projectedTotal} seats</span>
            </p>
          ) : null}

          {serverError ? (
            <div
              role="alert"
              className="rounded-control border border-danger/40 bg-panel p-3 text-sm text-danger"
            >
              <p>{serverError.message}</p>
              {serverError.requestId ? (
                <p className="mt-1 font-mono text-xs text-ink-muted">Ref {serverError.requestId}</p>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Dialog.Close asChild>
              <button
                type="button"
                disabled={isLoading}
                className="rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-ink hover:border-ink-muted disabled:opacity-50"
              >
                Cancel
              </button>
            </Dialog.Close>
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-control bg-accent px-4 py-2 text-sm font-medium text-panel disabled:opacity-50"
            >
              {isLoading
                ? 'Adding...'
                : parsedSeats !== null
                  ? `Add ${parsedSeats} ${parsedSeats === 1 ? 'seat' : 'seats'}`
                  : 'Add seats'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export interface AddSeatsDialogProps {
  event: EventDto | null;
  onClose: () => void;
}

/** Accessible Radix dialog showing current seats, pre-submit total, and live split-flap confirmation. */
export function AddSeatsDialog({ event, onClose }: AddSeatsDialogProps) {
  if (!event) return null;

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 w-full rounded-t-dialog border border-border bg-panel p-5 text-ink shadow-dialog sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-dialog sm:p-6">
          <div className="flex items-start justify-between gap-4 border-b border-border pb-3">
            <div>
              <Dialog.Title className="font-display text-3xl leading-none font-extrabold text-ink">
                Add seats
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-ink-muted">
                {event.name}
              </Dialog.Description>
            </div>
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
          <AddSeatsForm key={event.id} event={event} onClose={onClose} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
