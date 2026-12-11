import { useId } from 'react';
import type { FieldError, FieldErrors, UseFormRegister } from 'react-hook-form';
import {
  ADMIN_CATEGORIES,
  type BaseEventFormValues,
  type CreateEventFormValues,
} from './adminEventSchemas';

const inputCls =
  'w-full rounded-control border border-border bg-panel px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent';

function FieldErrorText({ id, error }: { id: string; error?: FieldError }) {
  if (!error?.message) return null;
  return (
    <p id={id} role="alert" className="text-xs text-danger">
      {error.message}
    </p>
  );
}

export interface EventFormFieldsProps<T extends BaseEventFormValues> {
  register: UseFormRegister<T>;
  errors: FieldErrors<T>;
  includeSeats?: boolean;
}

/** Shared accessible form fields for Add event and Edit event with live code uppercasing. */
export function EventFormFields<T extends BaseEventFormValues>({
  register,
  errors,
  includeSeats = false,
}: EventFormFieldsProps<T>) {
  const baseId = useId();
  const r = register as unknown as UseFormRegister<CreateEventFormValues>;
  const e = errors as unknown as FieldErrors<CreateEventFormValues>;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <label htmlFor={`${baseId}-code`} className="block text-sm font-medium text-ink">
          Event code
        </label>
        <input
          id={`${baseId}-code`}
          type="text"
          placeholder="MUM-01"
          aria-invalid={e.code ? 'true' : undefined}
          aria-describedby={e.code ? `${baseId}-code-err` : undefined}
          className={`${inputCls} font-mono uppercase`}
          {...r('code', {
            onChange: (ev) => {
              const target = ev.target as HTMLInputElement;
              target.value = target.value.toUpperCase();
            },
          })}
        />
        <FieldErrorText id={`${baseId}-code-err`} error={e.code} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${baseId}-cat`} className="block text-sm font-medium text-ink">
          Category
        </label>
        <select
          id={`${baseId}-cat`}
          aria-invalid={e.category ? 'true' : undefined}
          aria-describedby={e.category ? `${baseId}-cat-err` : undefined}
          className={inputCls}
          {...r('category')}
        >
          {ADMIN_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </option>
          ))}
        </select>
        <FieldErrorText id={`${baseId}-cat-err`} error={e.category} />
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <label htmlFor={`${baseId}-name`} className="block text-sm font-medium text-ink">
          Event name
        </label>
        <input
          id={`${baseId}-name`}
          type="text"
          aria-invalid={e.name ? 'true' : undefined}
          aria-describedby={e.name ? `${baseId}-name-err` : undefined}
          className={inputCls}
          {...r('name')}
        />
        <FieldErrorText id={`${baseId}-name-err`} error={e.name} />
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <label htmlFor={`${baseId}-venue`} className="block text-sm font-medium text-ink">
          Venue
        </label>
        <input
          id={`${baseId}-venue`}
          type="text"
          aria-invalid={e.venue ? 'true' : undefined}
          aria-describedby={e.venue ? `${baseId}-venue-err` : undefined}
          className={inputCls}
          {...r('venue')}
        />
        <FieldErrorText id={`${baseId}-venue-err`} error={e.venue} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${baseId}-starts`} className="block text-sm font-medium text-ink">
          Date and time
        </label>
        <input
          id={`${baseId}-starts`}
          type="datetime-local"
          aria-invalid={e.startsAt ? 'true' : undefined}
          aria-describedby={e.startsAt ? `${baseId}-starts-err` : undefined}
          className={inputCls}
          {...r('startsAt')}
        />
        <FieldErrorText id={`${baseId}-starts-err`} error={e.startsAt} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${baseId}-price`} className="block text-sm font-medium text-ink">
          Ticket price (INR)
        </label>
        <input
          id={`${baseId}-price`}
          type="text"
          inputMode="decimal"
          placeholder="0.00"
          aria-invalid={e.ticketPrice ? 'true' : undefined}
          aria-describedby={e.ticketPrice ? `${baseId}-price-err` : undefined}
          className={`${inputCls} tabular-nums`}
          {...r('ticketPrice')}
        />
        <FieldErrorText id={`${baseId}-price-err`} error={e.ticketPrice} />
      </div>

      {includeSeats ? (
        <div className="space-y-1.5">
          <label htmlFor={`${baseId}-seats`} className="block text-sm font-medium text-ink">
            Seats available
          </label>
          <input
            id={`${baseId}-seats`}
            type="text"
            inputMode="numeric"
            aria-invalid={e.seatsAvailable ? 'true' : undefined}
            aria-describedby={e.seatsAvailable ? `${baseId}-seats-err` : undefined}
            className={`${inputCls} tabular-nums`}
            {...r('seatsAvailable')}
          />
          <FieldErrorText id={`${baseId}-seats-err`} error={e.seatsAvailable} />
        </div>
      ) : null}
    </div>
  );
}
