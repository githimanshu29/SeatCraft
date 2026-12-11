import { seatcraftApi } from '../../app/api';
import type { EventDto, PagedResponse } from '../../lib/types';

export interface EventsPageQuery {
  page?: number;
  pageSize?: number;
}

/** Upcoming events RTK Query endpoint with page-merging cache support for Show more. */
export const eventsApi = seatcraftApi.injectEndpoints({
  endpoints: (build) => ({
    getUpcomingEvents: build.query<PagedResponse<EventDto>, EventsPageQuery | void>({
      query: (params) => ({
        url: '/events',
        params: {
          page: params?.page ?? 1,
          pageSize: params?.pageSize ?? 12,
        },
      }),
      serializeQueryArgs: ({ endpointName }) => endpointName,
      merge: (currentCache, incoming) => {
        if (incoming.page === 1) {
          return incoming;
        }
        const seen = new Set(currentCache.data.map((ev) => ev.id));
        for (const ev of incoming.data) {
          if (!seen.has(ev.id)) {
            currentCache.data.push(ev);
          }
        }
        currentCache.page = incoming.page;
        currentCache.pageSize = incoming.pageSize;
        currentCache.total = incoming.total;
      },
      forceRefetch: ({ currentArg, previousArg }) => currentArg?.page !== previousArg?.page,
      providesTags: ['Event'],
    }),
  }),
});

export const { useGetUpcomingEventsQuery } = eventsApi;
