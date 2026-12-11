import * as Dialog from '@radix-ui/react-dialog';
import { useId, useState } from 'react';
import { CloseIcon, ICON_DEFAULTS } from '../../components/icons';
import { mapApiError } from '../../lib/apiErrors';
import type { EventDto } from '../../lib/types';
import { useDeleteEventMutation } from '../events/eventsApi';

function DeleteEventForm({ event, onClose }: { event: EventDto; onClose: () => void }) {
  const inputId = useId();
  const [typed, setTyped] = useState('');
  const [serverError, setServerError] = useState<{
    message: string;
    requestId: string | null;
  } | null>(null);
  const [deleteEvent, { isLoading }] = useDeleteEventMutation();

  const matchesCode = typed.trim() === event.code;

  const handleConfirm = async () => {
    if (!matchesCode || isLoading) return;
    setServerError(null);
    try {
      await deleteEvent({ id: event.id }).unwrap();
      onClose();
    } catch (err) {
      const mapped = mapApiError(err);
      setServerError({ message: mapped.message, requestId: mapped.requestId });
    }
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={inputId} className="block text-sm font-medium text-ink">
          Event code
        </label>
        <input
          id={inputId}
          type="text"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value.toUpperCase());
            if (serverError) setServerError(null);
          }}
          placeholder={event.code}
          className="w-full rounded-control border border-border bg-panel px-3 py-2 font-mono text-sm uppercase text-ink focus:border-accent"
        />
      </div>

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
          type="button"
          onClick={() => void handleConfirm()}
          disabled={!matchesCode || isLoading}
          className="rounded-control bg-danger px-4 py-2 text-sm font-medium text-panel disabled:opacity-50"
        >
          {isLoading ? 'Deleting...' : 'Delete event'}
        </button>
      </div>
    </div>
  );
}

export interface DeleteEventDialogProps {
  event: EventDto | null;
  onClose: () => void;
}

/** Accessible Radix delete confirmation requiring exact event code input and surfacing 409 bookings conflicts. */
export function DeleteEventDialog({ event, onClose }: DeleteEventDialogProps) {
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
                Delete event?
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-ink-muted">
                Type <span className="font-mono font-semibold text-ink">{event.code}</span> to
                delete <span className="font-semibold text-ink">{event.name}</span>.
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
          <DeleteEventForm key={event.id} event={event} onClose={onClose} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
