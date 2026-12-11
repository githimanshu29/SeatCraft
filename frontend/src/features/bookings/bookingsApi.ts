import { seatcraftApi } from '../../app/api';
import type { BookingDto, PagedResponse } from '../../lib/types';

export interface BookTicketsInput {
  eventId: string;
  tickets: number;
}

export interface MyBookingsQueryArgs {
  page?: number;
  pageSize?: number;
}

/** Bookings RTK Query endpoints for booking, paginated user stubs, and cancellation. */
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
    getMyBookings: build.query<PagedResponse<BookingDto>, MyBookingsQueryArgs | void>({
      query: (args) => ({
        url: '/bookings/me',
        params: { page: args?.page ?? 1, pageSize: args?.pageSize ?? 12 },
      }),
      serializeQueryArgs: ({ endpointName }) => endpointName,
      merge: (currentCache, incoming) => {
        if (incoming.page === 1) return incoming;
        const byId = new Map(currentCache.data.map((b, i) => [b.id, i]));
        for (const item of incoming.data) {
          const idx = byId.get(item.id);
          if (idx === undefined) currentCache.data.push(item);
          else currentCache.data[idx] = item;
        }
        currentCache.page = incoming.page;
        currentCache.pageSize = incoming.pageSize;
        currentCache.total = incoming.total;
      },
      forceRefetch: ({ currentArg, previousArg }) =>
        (currentArg?.page ?? 1) !== (previousArg?.page ?? 1),
      providesTags: ['Booking'],
    }),
    cancelBooking: build.mutation<BookingDto, { bookingId: string }>({
      query: ({ bookingId }) => ({
        url: `/bookings/${bookingId}/cancel`,
        method: 'POST',
      }),
      async onQueryStarted({ bookingId }, { dispatch, queryFulfilled }) {
        try {
          const { data: updated } = await queryFulfilled;
          dispatch(
            bookingsApi.util.updateQueryData('getMyBookings', undefined, (draft) => {
              const idx = draft.data.findIndex((b) => b.id === bookingId);
              if (idx >= 0) draft.data[idx] = updated;
            }),
          );
        } catch {
          // Mutation errors are surfaced cleanly by callers via unwrap().
        }
      },
      invalidatesTags: ['Event', 'Booking'],
    }),
  }),
});

export const { useBookTicketsMutation, useGetMyBookingsQuery, useCancelBookingMutation } =
  bookingsApi;
