import { AppError } from '../../shared/errors.js';
import { toMajorPrice, totalMinorToMajor } from '../../shared/money.js';
import type { PaginatedResponse, PaginationQuery } from '../../shared/pagination.js';
import type { BookingRow, BookingsRepository, BookingStatus } from './bookings.repository.js';
import type { BookTicketsBody } from './bookings.schema.js';

export interface BookingDto {
  id: string;
  eventId: string;
  eventName: string;
  eventVenue: string;
  eventStartsAt: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  canCancel: boolean;
}

/** Maps a DB booking row (with joined event metadata) to the public Booking DTO. */
export function toBookingDto(row: BookingRow): BookingDto {
  return {
    id: row.id,
    eventId: row.eventId,
    eventName: row.eventName,
    eventVenue: row.eventVenue,
    eventStartsAt: row.eventStartsAt.toISOString(),
    tickets: row.tickets,
    unitPrice: toMajorPrice(row.unitPriceMinor),
    totalPrice: totalMinorToMajor(row.totalPriceMinor),
    status: row.status,
    bookedAt: row.bookedAt.toISOString(),
    cancelledAt: row.cancelledAt ? row.cancelledAt.toISOString() : null,
    canCancel: row.status === 'confirmed' && !row.eventStarted,
  };
}

/** Orchestrates booking creation and cancellation use cases. */
export function createBookingsService(repo: BookingsRepository) {
  return {
    async createBooking(
      userId: string,
      eventId: string,
      input: BookTicketsBody,
    ): Promise<BookingDto> {
      const booking = await repo.createBooking(userId, eventId, input.tickets);
      if (!booking) {
        throw new AppError(404, 'NOT_FOUND', 'Event not found');
      }
      return toBookingDto(booking);
    },

    async listUserBookings(
      userId: string,
      query: PaginationQuery,
    ): Promise<PaginatedResponse<BookingDto>> {
      const { rows, total } = await repo.listUserBookings(userId, query);
      return {
        data: rows.map(toBookingDto),
        page: query.page,
        pageSize: query.pageSize,
        total,
      };
    },

    async cancelBooking(userId: string, bookingId: string): Promise<BookingDto> {
      const booking = await repo.cancelBooking(userId, bookingId);
      if (!booking) {
        throw new AppError(404, 'NOT_FOUND', 'Booking not found');
      }
      return toBookingDto(booking);
    },
  };
}
