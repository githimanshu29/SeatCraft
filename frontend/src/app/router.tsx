import { lazy, Suspense, type ReactNode } from 'react';
import { useSelector } from 'react-redux';
import { Link, Navigate, type RouteObject } from 'react-router';
import { AppShell } from '../components/AppShell';
import { SignedOutPage } from '../features/auth/SignedOutPage';
import type { RootState } from './store';

const EventsPage = lazy(() =>
  import('../features/events/EventsPage').then((m) => ({ default: m.EventsPage })),
);
const BookingsPage = lazy(() =>
  import('../features/bookings/BookingsPage').then((m) => ({ default: m.BookingsPage })),
);
const AdminPage = lazy(() =>
  import('../features/admin/AdminPage').then((m) => ({ default: m.AdminPage })),
);

function RouteSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading view" className="space-y-4 py-4">
      <div className="h-8 w-48 animate-pulse rounded-control bg-border/60" />
      <div className="h-24 w-full animate-pulse rounded-dialog border border-border bg-panel" />
    </div>
  );
}

function LazyView({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteSkeleton />}>{children}</Suspense>;
}

function RequireAuth() {
  const { token, user } = useSelector((state: RootState) => state.auth);
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell />;
}

function PublicOnlyLogin() {
  const { token, user } = useSelector((state: RootState) => state.auth);
  if (token && user) {
    return <Navigate to="/" replace />;
  }
  return <SignedOutPage />;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const role = useSelector((state: RootState) => state.auth.user?.role);
  if (role !== 'admin') {
    return (
      <section aria-labelledby="forbidden-heading" className="space-y-3 py-6">
        <h1 id="forbidden-heading" className="font-display text-4xl font-bold text-ink">
          Admin access required
        </h1>
        <p className="max-w-[56ch] text-sm text-ink-muted">
          Only box office administrators can manage events and seat allocations.
        </p>
        <Link
          to="/"
          viewTransition
          className="inline-block rounded-control border border-border bg-panel px-4 py-2 text-sm font-medium text-ink hover:border-ink-muted"
        >
          Back to Events
        </Link>
      </section>
    );
  }
  return <>{children}</>;
}

function NotFoundView() {
  return (
    <section aria-labelledby="not-found-heading" className="mx-auto max-w-xl space-y-3 px-4 py-14">
      <h1 id="not-found-heading" className="font-display text-4xl font-bold text-ink">
        Page not found
      </h1>
      <p className="text-sm text-ink-muted">The page you asked for is not on the schedule.</p>
      <Link
        to="/"
        viewTransition
        className="inline-block rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-ink"
      >
        Back to Events
      </Link>
    </section>
  );
}

/** Route definitions shared between browser router and memory test routers. */
export function createAppRoutes(): RouteObject[] {
  return [
    {
      path: '/login',
      element: <PublicOnlyLogin />,
    },
    {
      path: '/',
      element: <RequireAuth />,
      children: [
        {
          index: true,
          element: (
            <LazyView>
              <EventsPage />
            </LazyView>
          ),
        },
        {
          path: 'bookings',
          element: (
            <LazyView>
              <BookingsPage />
            </LazyView>
          ),
        },
        {
          path: 'admin',
          element: (
            <RequireAdmin>
              <LazyView>
                <AdminPage />
              </LazyView>
            </RequireAdmin>
          ),
        },
      ],
    },
    {
      path: '*',
      element: <NotFoundView />,
    },
  ];
}
