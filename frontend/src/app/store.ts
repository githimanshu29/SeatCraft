import { configureStore } from '@reduxjs/toolkit';
import authReducer, { type AuthState } from '../features/auth/authSlice';
import { seatcraftApi } from './api';

/** Creates an isolated Redux store instance for the app or RTL integration tests. */
export function createAppStore(preloadedAuth?: AuthState) {
  return configureStore({
    reducer: {
      auth: authReducer,
      [seatcraftApi.reducerPath]: seatcraftApi.reducer,
    },
    ...(preloadedAuth ? { preloadedState: { auth: preloadedAuth } } : {}),
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(seatcraftApi.middleware),
  });
}

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
