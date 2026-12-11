import type { RouteObject } from 'react-router';

/** Compile-only route factory stub replaced during P4 GREEN. */
export function createAppRoutes(): RouteObject[] {
  return [
    {
      path: '*',
      element: (
        <main>
          <p>Not implemented</p>
        </main>
      ),
    },
  ];
}
