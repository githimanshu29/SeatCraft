import type { RouteObject } from 'react-router';
import {
  AdminRoute,
  BookingsRoute,
  EventsRoute,
  NotFoundView,
  PublicOnlyLogin,
  RequireAuth,
  RouteErrorBoundary,
} from './RouteGuards';

/** Route definitions shared between browser router and memory test routers. */
export function createAppRoutes(): RouteObject[] {
  return [
    {
      path: '/login',
      Component: PublicOnlyLogin,
      ErrorBoundary: RouteErrorBoundary,
    },
    {
      path: '/',
      Component: RequireAuth,
      ErrorBoundary: RouteErrorBoundary,
      children: [
        {
          index: true,
          Component: EventsRoute,
        },
        {
          path: 'events',
          Component: EventsRoute,
        },
        {
          path: 'bookings',
          Component: BookingsRoute,
        },
        {
          path: 'admin',
          Component: AdminRoute,
        },
      ],
    },
    {
      path: '*',
      Component: NotFoundView,
      ErrorBoundary: RouteErrorBoundary,
    },
  ];
}
