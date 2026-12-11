import { seatcraftApi } from '../../app/api';
import type { UserDto } from '../../lib/types';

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

/** Compile-only auth RTK Query endpoints stub replaced during P3 GREEN. */
export const authApi = seatcraftApi.injectEndpoints({
  endpoints: (build) => ({
    login: build.mutation<AuthResponse, LoginRequest>({
      queryFn: () => ({
        error: {
          status: 501,
          data: { error: { code: 'NOT_IMPLEMENTED', message: 'Not implemented' } },
        },
      }),
    }),
    register: build.mutation<AuthResponse, RegisterRequest>({
      queryFn: () => ({
        error: {
          status: 501,
          data: { error: { code: 'NOT_IMPLEMENTED', message: 'Not implemented' } },
        },
      }),
    }),
  }),
});

export const { useLoginMutation, useRegisterMutation } = authApi;
