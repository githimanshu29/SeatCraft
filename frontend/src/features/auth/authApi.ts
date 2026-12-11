import { seatcraftApi } from '../../app/api';
import type { UserDto } from '../../lib/types';
import { setCredentials } from './authSlice';

export interface AuthResponse {
  user: UserDto;
  token: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

/** Authentication RTK Query endpoints updating Redux auth state upon success. */
export const authApi = seatcraftApi.injectEndpoints({
  endpoints: (build) => ({
    login: build.mutation<AuthResponse, LoginRequest>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setCredentials(data));
        } catch {
          // Handled inline by form error mapper.
        }
      },
    }),
    register: build.mutation<AuthResponse, RegisterRequest>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setCredentials(data));
        } catch {
          // Handled inline by form error mapper.
        }
      },
    }),
  }),
});

export const { useLoginMutation, useRegisterMutation } = authApi;
