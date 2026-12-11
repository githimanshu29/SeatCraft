import { AppError } from '../../shared/errors.js';
import { toMajorPrice, toMinorUnits } from '../../shared/money.js';
import type { PaginatedResponse, PaginationQuery } from '../../shared/pagination.js';
import type { EventRow, EventsRepository, UpdateEventRecord } from './events.repository.js';
import type {
  AddSeatsBody,
  CreateEventBody,
  EventCategory,
  SearchEventsQuery,
  UpdateEventBody,
} from './events.schema.js';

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

async function parseFutureStartsAt(repo: EventsRepository, isoStartsAt: string): Promise<Date> {
  const startsAt = new Date(isoStartsAt);
  const dbNow = await repo.getDbNow();
  if (startsAt.getTime() <= dbNow.getTime()) {
    throw AppError.validation('Request validation failed', [
      { field: 'startsAt', message: 'startsAt must be in the future' },
    ]);
  }
  return startsAt;
}

/** Orchestrates event use cases without HTTP dependencies. */
export function createEventsService(repo: EventsRepository) {
  return {
    async createEvent(input: CreateEventBody): Promise<EventDto> {
      const startsAt = await parseFutureStartsAt(repo, input.startsAt);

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

    async updateEvent(id: string, input: UpdateEventBody): Promise<EventDto> {
      const fields: UpdateEventRecord = {};
      if (input.code !== undefined) fields.code = input.code;
      if (input.name !== undefined) fields.name = input.name;
      if (input.venue !== undefined) fields.venue = input.venue;
      if (input.category !== undefined) fields.category = input.category;
      if (input.startsAt !== undefined) {
        fields.startsAt = await parseFutureStartsAt(repo, input.startsAt);
      }
      if (input.ticketPrice !== undefined) {
        fields.ticketPriceMinor = toMinorUnits(input.ticketPrice);
      }

      const updated = await repo.updateEvent(id, fields);
      if (!updated) {
        throw new AppError(404, 'NOT_FOUND', 'Event not found');
      }

      return toEventDto(updated);
    },

    async addSeats(id: string, input: AddSeatsBody): Promise<EventDto> {
      const updated = await repo.addSeats(id, input.seats);
      if (!updated) {
        throw new AppError(404, 'NOT_FOUND', 'Event not found');
      }

      return toEventDto(updated);
    },

    async deleteEvent(id: string): Promise<void> {
      const deleted = await repo.deleteEvent(id);
      if (!deleted) {
        throw new AppError(404, 'NOT_FOUND', 'Event not found');
      }
    },

    async listUpcomingEvents(query: PaginationQuery): Promise<PaginatedResponse<EventDto>> {
      const { rows, total } = await repo.listUpcomingEvents(query);
      return {
        data: rows.map(toEventDto),
        page: query.page,
        pageSize: query.pageSize,
        total,
      };
    },

    async searchEvents(query: SearchEventsQuery): Promise<PaginatedResponse<EventDto>> {
      const { rows, total } = await repo.searchEvents({
        name: query.name,
        venue: query.venue,
        category: query.category,
        minPriceMinor: query.minPrice !== undefined ? toMinorUnits(query.minPrice) : undefined,
        maxPriceMinor: query.maxPrice !== undefined ? toMinorUnits(query.maxPrice) : undefined,
        dateFrom: query.dateFrom !== undefined ? new Date(query.dateFrom) : undefined,
        dateTo: query.dateTo !== undefined ? new Date(query.dateTo) : undefined,
        page: query.page,
        pageSize: query.pageSize,
      });
      return {
        data: rows.map(toEventDto),
        page: query.page,
        pageSize: query.pageSize,
        total,
      };
    },
  };
}
