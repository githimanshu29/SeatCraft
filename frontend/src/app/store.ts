import { configureStore, type Middleware } from '@reduxjs/toolkit';
import authReducer, {
  markSessionExpired,
  setCredentials,
  signOut,
  type AuthState,
} from '../features/auth/authSlice';
import { clearSession, saveSession } from '../features/auth/tokenStorage';
import { seatcraftApi } from './api';

const sessionSyncMiddleware: Middleware = () => (next) => (action) => {
  if (setCredentials.match(action)) {
    saveSession(action.payload);
  } else if (signOut.match(action) || markSessionExpired.match(action)) {
    clearSession();
  }
  return next(action);
};

/** Creates an isolated Redux store instance for the app or RTL integration tests. */
export function createAppStore(preloadedAuth?: AuthState) {
  return configureStore({
    reducer: {
      auth: authReducer,
      [seatcraftApi.reducerPath]: seatcraftApi.reducer,
    },
    ...(preloadedAuth ? { preloadedState: { auth: preloadedAuth } } : {}),
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(seatcraftApi.middleware, sessionSyncMiddleware),
  });
}

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
