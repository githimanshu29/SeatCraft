import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { UserDto } from '../../lib/types';
import { loadSession, type StoredSession } from './tokenStorage';

export interface AuthState {
  token: string | null;
  user: UserDto | null;
  sessionExpired: boolean;
}

const stored = loadSession();

const initialState: AuthState = {
  token: stored?.token ?? null,
  user: stored?.user ?? null,
  sessionExpired: false,
};

/** Pure auth session state slice holding JWT token, user profile, and expiry flag. */
export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<StoredSession>) {
      state.token = action.payload.token;
      state.user = action.payload.user;
      state.sessionExpired = false;
    },
    markSessionExpired(state) {
      state.token = null;
      state.user = null;
      state.sessionExpired = true;
    },
    signOut(state) {
      state.token = null;
      state.user = null;
      state.sessionExpired = false;
    },
    acknowledgeSessionExpired(state) {
      state.sessionExpired = false;
    },
  },
});

export const { setCredentials, markSessionExpired, signOut, acknowledgeSessionExpired } =
  authSlice.actions;
export default authSlice.reducer;
