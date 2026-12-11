import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { seatcraftApi } from '../app/api';
import type { RootState } from '../app/store';
import { acknowledgeSessionExpired } from '../features/auth/authSlice';

/** Global offline notice and 401 session-expired recovery modal mounted across public and auth views. */
export function GlobalStatusLayer() {
  const dispatch = useDispatch();
  const sessionExpired = useSelector((state: RootState) => state.auth.sessionExpired);
  const [offline, setOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  );

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => setOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const handleDismissExpired = () => {
    dispatch(acknowledgeSessionExpired());
    dispatch(seatcraftApi.util.resetApiState());
  };

  return (
    <>
      {offline ? (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-danger/40 bg-panel px-4 py-2 text-center text-xs font-medium text-danger"
        >
          You are offline. Reconnect to book seats or load fresh schedules.
        </div>
      ) : null}

      <Dialog.Root
        open={sessionExpired}
        onOpenChange={(open) => {
          if (!open) handleDismissExpired();
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40" />
          <Dialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto max-w-sm -translate-y-1/2 rounded-dialog border border-border bg-panel p-6 text-ink shadow-dialog">
            <Dialog.Title className="font-display text-3xl leading-none font-extrabold text-ink">
              Your session has ended
            </Dialog.Title>
            <Dialog.Description className="mt-3 text-sm text-ink-muted">
              Sign in again to continue browsing events, booking seats, or viewing your stubs.
            </Dialog.Description>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={handleDismissExpired}
                className="rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-ink"
              >
                Sign in again
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
