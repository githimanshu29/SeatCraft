import { AppError } from '../../shared/errors.js';
import { toMajorPrice, toMinorUnits } from '../../shared/money.js';
import type { EventRow, EventsRepository } from './events.repository.js';
import type { CreateEventBody, EventCategory } from './events.schema.js';

export interface EventDto {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
  status: 'open' | 'sold_out' | 'started';
  bookable: boolean;
}

/** Maps a database event row (with DB-derived started flag) to the public API Event DTO. */
export function toEventDto(row: EventRow): EventDto {
  const status: EventDto['status'] = row.started
    ? 'started'
    : row.seatsAvailable === 0
      ? 'sold_out'
      : 'open';

  return {
    id: row.id,
    code: row.code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: row.startsAt.toISOString(),
    ticketPrice: toMajorPrice(row.ticketPriceMinor),
    seatsAvailable: row.seatsAvailable,
    status,
    bookable: status === 'open',
  };
}

/** Orchestrates event use cases without HTTP dependencies. */
export function createEventsService(repo: EventsRepository) {
  return {
    async createEvent(input: CreateEventBody): Promise<EventDto> {
      const startsAt = new Date(input.startsAt);
      const dbNow = await repo.getDbNow();
      if (startsAt.getTime() <= dbNow.getTime()) {
        throw AppError.validation('Request validation failed', [
          { field: 'startsAt', message: 'startsAt must be in the future' },
        ]);
      }

      const row = await repo.createEvent({
        code: input.code,
        name: input.name,
        venue: input.venue,
        category: input.category,
        startsAt,
        ticketPriceMinor: toMinorUnits(input.ticketPrice),
        seatsAvailable: input.seatsAvailable,
      });

      return toEventDto(row);
    },
  };
}
