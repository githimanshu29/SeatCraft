import type { EventDto } from './types';

export interface FormattedEventDate {
  monthKey: string;
  monthHeading: string;
  dayNumber: string;
  weekday: string;
  timeLabel: string;
  zoneLabel: string;
}

export interface FormattedSeatState {
  text: string;
  tone: 'muted' | 'brass';
}

/** Formats minor/INR ticket price via Intl.NumberFormat('en-IN'), returning "Free" when 0. */
export function formatInr(amount: number): string {
  if (amount === 0) {
    return 'Free';
  }
  const hasPaise = amount % 1 !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: hasPaise ? 2 : 0,
  }).format(amount);
}

/** Formats a UTC ISO timestamp in the viewer's local timezone for schedule and detail views. */
export function formatEventParts(isoUtc: string): FormattedEventDate {
  const d = new Date(isoUtc);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const monthHeading = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(d);
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d);
  const timeLabel = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
  const zonePart = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' })
    .formatToParts(d)
    .find((p) => p.type === 'timeZoneName');

  return {
    monthKey: `${year}-${month}`,
    monthHeading,
    dayNumber: String(d.getDate()).padStart(2, '0'),
    weekday,
    timeLabel,
    zoneLabel: zonePart?.value ?? '',
  };
}

/** Maps an event's status and seat count to exact Box Office copy and tone. */
export function formatSeatsState(event: EventDto): FormattedSeatState {
  if (event.status === 'started') {
    return { text: 'Already started', tone: 'muted' };
  }
  if (event.status === 'sold_out' || event.seatsAvailable <= 0) {
    return { text: 'Sold out', tone: 'muted' };
  }
  if (event.seatsAvailable < 10) {
    return { text: `Only ${event.seatsAvailable} left`, tone: 'brass' };
  }
  return { text: `${event.seatsAvailable} seats`, tone: 'muted' };
}
