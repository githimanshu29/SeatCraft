import { seatcraftApi } from '../../app/api';
import type { EventDto, PagedResponse } from '../../lib/types';
import type { EventsSearchQueryArgs } from './eventFilters';

export type EventsPageQuery = EventsSearchQueryArgs;

function cleanParams(args?: EventsSearchQueryArgs): Record<string, string | number> {
  const out: Record<string, string | number> = {
    page: args?.page ?? 1,
    pageSize: args?.pageSize ?? 12,
  };
  if (args?.name) out.name = args.name;
  if (args?.venue) out.venue = args.venue;
  if (args?.category) out.category = args.category;
  if (args?.minPrice !== undefined) out.minPrice = args.minPrice;
  if (args?.maxPrice !== undefined) out.maxPrice = args.maxPrice;
  if (args?.dateFrom) out.dateFrom = args.dateFrom;
  if (args?.dateTo) out.dateTo = args.dateTo;
  return out;
}

function isSearchQuery(args?: EventsSearchQueryArgs): boolean {
  if (!args) return false;
  return Boolean(
    args.name ||
    args.venue ||
    args.category ||
    args.minPrice !== undefined ||
    args.maxPrice !== undefined ||
    args.dateFrom ||
    args.dateTo,
  );
}

export interface CreateEventPayload {
  code: string;
  name: string;
  venue: string;
  category: EventDto['category'];
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export type UpdateEventPayload = Partial<Omit<CreateEventPayload, 'seatsAvailable'>>;

/** Upcoming list and filtered search RTK Query endpoint with per-filter pagination merging. */
export const eventsApi = seatcraftApi.injectEndpoints({
  endpoints: (build) => ({
    getUpcomingEvents: build.query<PagedResponse<EventDto>, EventsSearchQueryArgs | void>({
      query: (args) => {
        const params = cleanParams(args ?? undefined);
        return {
          url: isSearchQuery(args ?? undefined) ? '/events/search' : '/events',
          params,
        };
      },
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const p = cleanParams(queryArgs ?? undefined);
        delete p.page;
        return `${endpointName}:${JSON.stringify(p)}`;
      },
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
      forceRefetch: ({ currentArg, previousArg }) =>
        (currentArg?.page ?? 1) !== (previousArg?.page ?? 1),
      providesTags: ['Event'],
    }),
    createEvent: build.mutation<EventDto, CreateEventPayload>({
      query: (body) => ({ url: '/events', method: 'POST', body }),
      invalidatesTags: ['Event'],
    }),
    updateEvent: build.mutation<EventDto, { id: string; body: UpdateEventPayload }>({
      query: ({ id, body }) => ({ url: `/events/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Event'],
    }),
    addSeats: build.mutation<EventDto, { id: string; seats: number }>({
      query: ({ id, seats }) => ({
        url: `/events/${id}/add-seats`,
        method: 'POST',
        body: { seats },
      }),
      invalidatesTags: ['Event'],
    }),
    deleteEvent: build.mutation<void, { id: string }>({
      query: ({ id }) => ({ url: `/events/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Event'],
    }),
  }),
});

export const {
  useGetUpcomingEventsQuery,
  useCreateEventMutation,
  useUpdateEventMutation,
  useAddSeatsMutation,
  useDeleteEventMutation,
} = eventsApi;
