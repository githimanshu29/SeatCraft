import { useMemo } from 'react';
import { Provider } from 'react-redux';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { createAppRoutes } from './router';
import { createAppStore, type AppStore } from './store';

/** Root application component wiring Redux session state and React Router data routes. */
export function App({ store }: { store?: AppStore }) {
  const appStore = useMemo(() => store ?? createAppStore(), [store]);
  const router = useMemo(() => createBrowserRouter(createAppRoutes()), []);

  return (
    <Provider store={appStore}>
      <RouterProvider router={router} />
    </Provider>
  );
}
