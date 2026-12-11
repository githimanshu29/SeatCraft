import * as Dialog from '@radix-ui/react-dialog';
import { CloseIcon, ICON_DEFAULTS } from '../../components/icons';
import { mapApiError } from '../../lib/apiErrors';
import type { BookingDto } from '../../lib/types';

export interface CancelBookingDialogProps {
  booking: BookingDto | null;
  error: unknown;
  isSubmitting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Accessible Radix confirmation dialog for booking cancellation without payment/refund claims. */
export function CancelBookingDialog({
  booking,
  error,
  isSubmitting,
  onConfirm,
  onClose,
}: CancelBookingDialogProps) {
  if (!booking) return null;
  const mappedError = error ? mapApiError(error) : null;
  const ticketWord = booking.tickets === 1 ? 'ticket' : 'tickets';

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 w-full rounded-t-dialog border border-border bg-panel p-5 text-ink shadow-dialog sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-dialog sm:p-6">
          <div className="flex items-start justify-between gap-4 border-b border-border pb-3">
            <Dialog.Title className="font-display text-3xl leading-none font-extrabold text-ink">
              Cancel this booking?
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                disabled={isSubmitting}
                className="rounded-control border border-border bg-surface p-1.5 text-ink hover:border-ink-muted disabled:opacity-50"
              >
                <CloseIcon {...ICON_DEFAULTS} size={18} />
              </button>
            </Dialog.Close>
          </div>

          <Dialog.Description className="mt-4 text-sm text-ink">
            Cancel{' '}
            <span className="font-semibold">
              {booking.tickets} {ticketWord}
            </span>{' '}
            for <span className="font-semibold">{booking.eventName}</span>? The seats will return to
            the event.
          </Dialog.Description>

          {mappedError ? (
            <div
              role="alert"
              className="mt-4 rounded-control border border-danger/40 bg-panel p-3 text-sm text-danger"
            >
              <p>{mappedError.message}</p>
              {mappedError.requestId ? (
                <p className="mt-1 font-mono text-xs text-ink-muted">Ref {mappedError.requestId}</p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Dialog.Close asChild>
              <button
                type="button"
                disabled={isSubmitting}
                className="rounded-control border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:border-ink-muted disabled:opacity-50"
              >
                Keep booking
              </button>
            </Dialog.Close>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isSubmitting}
              className="rounded-control bg-danger px-4 py-2.5 text-sm font-medium text-panel disabled:opacity-50"
            >
              {isSubmitting ? 'Cancelling...' : 'Cancel booking'}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
