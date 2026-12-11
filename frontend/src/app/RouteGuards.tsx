import { lazy, Suspense, type ReactNode } from 'react';
import { useSelector } from 'react-redux';
import { Link, Navigate } from 'react-router';
import { GlobalStatusLayer } from '../components/GlobalStatusLayer';
import { SignedOutPage } from '../features/auth/SignedOutPage';
import type { RootState } from './store';

const loadAppShell = () => import('../components/AppShell');
const loadEventsPage = () => import('../features/events/EventsPage');

const LazyAppShell = lazy(() => loadAppShell().then((m) => ({ default: m.AppShell })));
const LazyEventsPage = lazy(() => loadEventsPage().then((m) => ({ default: m.EventsPage })));
const LazyBookingsPage = lazy(() =>
  import('../features/bookings/BookingsPage').then((m) => ({ default: m.BookingsPage })),
);
const LazyAdminPage = lazy(() =>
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

/** Protects authenticated routes and lazy-loads the Box Office AppShell. */
export function RequireAuth() {
  const { token, user } = useSelector((state: RootState) => state.auth);
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }
  void loadEventsPage();
  return (
    <LazyView>
      <LazyAppShell />
    </LazyView>
  );
}

/** Redirects already-authenticated sessions away from /login to the programme. */
export function PublicOnlyLogin() {
  const { token, user } = useSelector((state: RootState) => state.auth);
  if (token && user) {
    return <Navigate to="/" replace />;
  }
  return (
    <>
      <GlobalStatusLayer />
      <SignedOutPage />
    </>
  );
}

/** Guards admin-only views behind an explicit role check and Back to Events link. */
export function AdminRoute() {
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
  return (
    <LazyView>
      <LazyAdminPage />
    </LazyView>
  );
}

/** Lazy wrapper for the Events programme route. */
export function EventsRoute() {
  return (
    <LazyView>
      <LazyEventsPage />
    </LazyView>
  );
}

/** Lazy wrapper for the My Bookings route. */
export function BookingsRoute() {
  return (
    <LazyView>
      <LazyBookingsPage />
    </LazyView>
  );
}

/** Catch-all 404 screen written in Seatcraft voice. */
export function NotFoundView() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <GlobalStatusLayer />
      <main className="mx-auto max-w-xl px-4 py-14">
        <section aria-labelledby="not-found-heading" className="space-y-3">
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
      </main>
    </div>
  );
}

/** Route-level error boundary keeping unexpected render crashes inside Box Office chrome. */
export function RouteErrorBoundary() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <GlobalStatusLayer />
      <main className="mx-auto max-w-xl px-4 py-14">
        <section aria-labelledby="route-error-heading" className="space-y-4">
          <h1 id="route-error-heading" className="font-display text-4xl font-bold text-ink">
            Something went wrong
          </h1>
          <p className="text-sm text-ink-muted">
            An unexpected view error occurred. Return to Events or reload the page.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/"
              viewTransition
              className="inline-block rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-ink"
            >
              Back to Events
            </Link>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-control border border-border bg-panel px-4 py-2 text-sm font-medium text-ink hover:border-ink-muted"
            >
              Reload page
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
