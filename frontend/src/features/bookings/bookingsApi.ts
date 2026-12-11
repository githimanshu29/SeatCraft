import { seatcraftApi } from '../../app/api';
import type { BookingDto } from '../../lib/types';

export interface BookTicketsInput {
  eventId: string;
  tickets: number;
}

/** Compile-only bookings RTK Query stub replaced during P8 GREEN. */
export const bookingsApi = seatcraftApi.injectEndpoints({
  endpoints: (build) => ({
    bookTickets: build.mutation<BookingDto, BookTicketsInput>({
      queryFn: () => ({
        error: {
          status: 501,
          data: { error: { code: 'NOT_IMPLEMENTED', message: 'Not implemented' } },
        },
      }),
    }),
  }),
});

export const { useBookTicketsMutation } = bookingsApi;
