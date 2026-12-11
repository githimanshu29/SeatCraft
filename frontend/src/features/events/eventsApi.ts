import { seatcraftApi } from '../../app/api';
import type { EventDto, PagedResponse } from '../../lib/types';

export interface EventsPageQuery {
  page?: number;
  pageSize?: number;
}

/** Compile-only upcoming events RTK Query stub replaced during P6 GREEN. */
export const eventsApi = seatcraftApi.injectEndpoints({
  endpoints: (build) => ({
    getUpcomingEvents: build.query<PagedResponse<EventDto>, EventsPageQuery | void>({
      queryFn: () => ({
        error: {
          status: 501,
          data: { error: { code: 'NOT_IMPLEMENTED', message: 'Not implemented' } },
        },
      }),
    }),
  }),
});

export const { useGetUpcomingEventsQuery } = eventsApi;
