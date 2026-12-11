import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { UserDto } from '../../lib/types';
import type { StoredSession } from './tokenStorage';

export interface AuthState {
  token: string | null;
  user: UserDto | null;
  sessionExpired: boolean;
}

const initialState: AuthState = {
  token: null,
  user: null,
  sessionExpired: false,
};

/** Compile-only auth slice stub replaced during P2 GREEN. */
export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(_state, _action: PayloadAction<StoredSession>) {},
    markSessionExpired(_state) {},
    signOut(_state) {},
  },
});

export const { setCredentials, markSessionExpired, signOut } = authSlice.actions;
export default authSlice.reducer;
