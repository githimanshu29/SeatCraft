import { seatcraftApi } from '../../app/api';
import type { BookingDto } from '../../lib/types';

export interface BookTicketsInput {
  eventId: string;
  tickets: number;
}

/** Bookings RTK Query endpoints triggering event seat refreshes after mutations. */
export const bookingsApi = seatcraftApi.injectEndpoints({
  endpoints: (build) => ({
    bookTickets: build.mutation<BookingDto, BookTicketsInput>({
      query: ({ eventId, tickets }) => ({
        url: `/events/${eventId}/book`,
        method: 'POST',
        body: { tickets },
      }),
      invalidatesTags: ['Event', 'Booking'],
    }),
  }),
});

export const { useBookTicketsMutation } = bookingsApi;
