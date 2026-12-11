import { zodResolver } from '@hookform/resolvers/zod';
import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CloseIcon, ICON_DEFAULTS } from '../../components/icons';
import type { EventDto } from '../../lib/types';
import { useUpdateEventMutation } from '../events/eventsApi';
import {
  applyEventServerError,
  baseEventFormSchema,
  buildEventPatchPayload,
  isoToDatetimeLocal,
  type BaseEventFormValues,
} from './adminEventSchemas';
import { EventFormFields } from './EventFormFields';

const EDIT_FIELDS = ['code', 'name', 'venue', 'category', 'startsAt', 'ticketPrice'] as const;

function EditEventForm({ event, onClose }: { event: EventDto; onClose: () => void }) {
  const [banner, setBanner] = useState<{ message: string; requestId: string | null } | null>(null);
  const [updateEvent, { isLoading }] = useUpdateEventMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<BaseEventFormValues>({
    resolver: zodResolver(baseEventFormSchema),
    defaultValues: {
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      startsAt: isoToDatetimeLocal(event.startsAt),
      ticketPrice: event.ticketPrice.toFixed(2),
    },
  });

  const onSubmit = async (values: BaseEventFormValues) => {
    setBanner(null);
    const patch = buildEventPatchPayload(event, values);
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }
    try {
      await updateEvent({ id: event.id, body: patch }).unwrap();
      onClose();
    } catch (err) {
      applyEventServerError(err, EDIT_FIELDS, setError, setBanner);
    }
  };

  return (
    <form noValidate onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="mt-4 space-y-4">
      <EventFormFields register={register} errors={errors} />
      {banner ? (
        <div
          role="alert"
          className="rounded-control border border-danger/40 bg-panel p-3 text-sm text-danger"
        >
          <p>{banner.message}</p>
          {banner.requestId ? (
            <p className="mt-1 font-mono text-xs text-ink-muted">Ref {banner.requestId}</p>
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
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
          className="rounded-control bg-ink px-4 py-2 text-sm font-medium text-panel disabled:opacity-50"
        >
          {isLoading ? 'Saving...' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}

export interface EditEventDialogProps {
  event: EventDto | null;
  onClose: () => void;
}

/** Accessible Radix edit dialog prefilled from list data and sending partial PUT diffs. */
export function EditEventDialog({ event, onClose }: EditEventDialogProps) {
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
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[92vh] w-full overflow-y-auto rounded-t-dialog border border-border bg-panel p-5 text-ink shadow-dialog sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-w-xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-dialog sm:p-6">
          <div className="flex items-start justify-between gap-4 border-b border-border pb-3">
            <div>
              <Dialog.Title className="font-display text-3xl leading-none font-extrabold text-ink">
                Edit event
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-xs text-ink-muted">
                Update programme details. Only modified fields are sent.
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
          <EditEventForm key={event.id} event={event} onClose={onClose} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
