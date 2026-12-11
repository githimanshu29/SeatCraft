import type { RouteObject } from 'react-router';
import {
  AdminRoute,
  BookingsRoute,
  EventsRoute,
  NotFoundView,
  PublicOnlyLogin,
  RequireAuth,
} from './RouteGuards';

/** Route definitions shared between browser router and memory test routers. */
export function createAppRoutes(): RouteObject[] {
  return [
    {
      path: '/login',
      Component: PublicOnlyLogin,
    },
    {
      path: '/',
      Component: RequireAuth,
      children: [
        {
          index: true,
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
    },
  ];
}
