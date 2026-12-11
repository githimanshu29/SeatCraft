import { Link } from 'react-router';
import { formatEventParts, formatInr } from '../../lib/format';
import type { BookingDto, EventCategory } from '../../lib/types';
import { EventPlate } from '../events/EventPlateSvg';

export interface TicketStubProps {
  booking: BookingDto;
  category?: EventCategory;
  headingAs?: 'h2' | 'h3';
  animatePrint?: boolean;
  animateTear?: boolean;
  showBookingsLink?: boolean;
  onClose?: () => void;
  onCancelClick?: () => void;
}

function buildBarcodeBars(id: string): number[] {
  const bars: number[] = [];
  for (let i = 0; i < 24; i += 1) {
    const code = id.charCodeAt(i % id.length);
    bars.push((code + i) % 3 === 0 ? 3 : (code + i) % 2 === 0 ? 2 : 1);
  }
  return bars;
}

/** Physical box-office ticket object with perforated notches, mono reference, and barcode. */
export function TicketStub({
  booking,
  category,
  headingAs = 'h3',
  animatePrint = false,
  animateTear = false,
  showBookingsLink = false,
  onClose,
  onCancelClick,
}: TicketStubProps) {
  const ticketRef = booking.id.slice(0, 8).toUpperCase();
  const parts = formatEventParts(booking.eventStartsAt);
  const cancelledParts = booking.cancelledAt ? formatEventParts(booking.cancelledAt) : null;
  const cancelled = booking.status === 'cancelled';
  const bars = buildBarcodeBars(booking.id);
  const HeadingTag = headingAs;

  return (
    <article
      data-tearing={animateTear ? 'true' : undefined}
      className={[
        'ticket-perforation-mask rounded-dialog border border-border text-ink',
        cancelled ? 'border-dashed bg-surface' : 'bg-panel',
        animatePrint ? 'animate-ticket-print' : '',
        animateTear ? 'animate-ticket-tear' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_11.5rem]">
        <div className="space-y-3 border-b border-dashed border-border p-5 sm:border-r sm:border-b-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={`text-xs font-medium ${cancelled ? 'text-danger' : 'text-moss'}`}>
                {cancelled ? 'Cancelled' : 'Confirmed'}
              </p>
              <HeadingTag
                className={`mt-1 font-display text-2xl leading-tight font-bold ${
                  cancelled ? 'text-ink-muted line-through' : 'text-ink'
                }`}
              >
                {booking.eventName}
              </HeadingTag>
              <p className="mt-0.5 text-sm text-ink-muted">{booking.eventVenue}</p>
            </div>
            {category ? (
              <EventPlate
                code={ticketRef}
                category={category}
                className="h-14 w-14 shrink-0 border border-border bg-surface p-1 text-ink"
              />
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-xs">
            <div>
              <span className="block text-ink-muted">Date & time</span>
              <span className="font-medium text-ink">
                {parts.weekday}, {parts.dayNumber} {parts.monthHeading} · {parts.timeLabel}{' '}
                {parts.zoneLabel}
              </span>
            </div>
            <div className="text-right tabular-nums">
              <span className="block text-ink-muted">
                {booking.tickets} × {formatInr(booking.unitPrice)}
              </span>
              <span className="text-sm font-semibold text-ink">
                {formatInr(booking.totalPrice)}
              </span>
            </div>
          </div>

          {cancelled && cancelledParts ? (
            <p className="text-xs text-ink-muted">
              Cancelled {cancelledParts.dayNumber} {cancelledParts.monthHeading} ·{' '}
              {cancelledParts.timeLabel}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col justify-between gap-4 bg-surface/60 p-5">
          <div>
            <span className="block text-xs text-ink-muted">Ticket ref</span>
            <p
              className={`mt-0.5 font-mono text-lg font-medium tracking-wider ${
                cancelled ? 'text-ink-muted' : 'text-ink'
              }`}
            >
              {ticketRef}
            </p>
          </div>

          <svg
            aria-hidden="true"
            viewBox="0 0 96 28"
            className={`h-7 w-full ${cancelled ? 'text-ink/35' : 'text-ink/80'}`}
            preserveAspectRatio="none"
          >
            {bars.map((w, idx) => (
              <rect key={idx} x={idx * 4} y={0} width={w} height={28} fill="currentColor" />
            ))}
          </svg>

          {showBookingsLink ? (
            <Link
              to="/bookings"
              viewTransition
              onClick={onClose}
              className="inline-block text-center text-xs font-medium text-accent underline-offset-2 hover:underline"
            >
              View in My bookings
            </Link>
          ) : null}

          {!cancelled && booking.canCancel && onCancelClick ? (
            <button
              type="button"
              onClick={onCancelClick}
              className="w-full rounded-control border border-danger/40 bg-panel px-3 py-1.5 text-xs font-medium text-danger hover:border-danger"
            >
              Cancel booking
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
