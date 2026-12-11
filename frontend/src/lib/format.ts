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

/** Compile-only currency formatter stub replaced during P6 GREEN. */
export function formatInr(_amount: number): string {
  return '';
}

/** Compile-only date formatter stub replaced during P6 GREEN. */
export function formatEventParts(_isoUtc: string): FormattedEventDate {
  return {
    monthKey: '',
    monthHeading: '',
    dayNumber: '',
    weekday: '',
    timeLabel: '',
    zoneLabel: '',
  };
}

/** Compile-only seat-state formatter stub replaced during P6 GREEN. */
export function formatSeatsState(_event: EventDto): FormattedSeatState {
  return { text: '', tone: 'muted' };
}
