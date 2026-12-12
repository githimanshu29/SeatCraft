import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { markSessionExpired, type AuthState } from '../features/auth/authSlice';

function resolveApiBaseUrl(configuredUrl: unknown): string {
  if (typeof configuredUrl === 'string') {
    const normalized = configuredUrl.trim().replace(/\/+$/, '');
    if (normalized.length > 0) {
      return normalized;
    }
  }
  const origin = typeof window !== 'undefined' ? window.location?.origin : undefined;
  if (origin && origin !== 'null') {
    return `${origin}/api`;
  }
  return 'http://localhost:5173/api';
}

const apiBaseUrl = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

const rawBaseQuery = fetchBaseQuery({
  baseUrl: apiBaseUrl,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as { auth?: AuthState }).auth?.token;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  },
  fetchFn: (...args) => globalThis.fetch(...args),
});

const baseQueryWithSessionHandling: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const result = await rawBaseQuery(args, api, extraOptions);
  const url = typeof args === 'string' ? args : args.url;
  if (
    result.error?.status === 401 &&
    !url.startsWith('/auth/login') &&
    !url.startsWith('/auth/register')
  ) {
    api.dispatch(markSessionExpired());
  }
  return result;
};

/** Central Seatcraft RTK Query client handling Bearer injection and 401 expiry recovery. */
export const seatcraftApi = createApi({
  reducerPath: 'seatcraftApi',
  baseQuery: baseQueryWithSessionHandling,
  tagTypes: ['Event', 'Booking'],
  endpoints: () => ({}),
});
