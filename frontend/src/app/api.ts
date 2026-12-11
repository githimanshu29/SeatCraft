import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

const apiBaseUrl =
  typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
    ? `${window.location.origin}/api`
    : 'http://localhost:5173/api';

/** Compile-only RTK Query API stub replaced during P2 GREEN. */
export const seatcraftApi = createApi({
  reducerPath: 'seatcraftApi',
  baseQuery: fetchBaseQuery({
    baseUrl: apiBaseUrl,
    fetchFn: (...args) => globalThis.fetch(...args),
  }),
  tagTypes: ['Event', 'Booking'],
  endpoints: () => ({}),
});
