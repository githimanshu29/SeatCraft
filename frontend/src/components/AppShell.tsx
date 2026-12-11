import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, Outlet } from 'react-router';
import { seatcraftApi } from '../app/api';
import type { RootState } from '../app/store';
import { signOut } from '../features/auth/authSlice';
import { getCurrentTheme, toggleTheme, type ThemeName } from '../lib/theme';
import { GlobalStatusLayer } from './GlobalStatusLayer';
import {
  AccountIcon,
  AdminNavIcon,
  BookingsNavIcon,
  DarkThemeIcon,
  EventsNavIcon,
  ICON_DEFAULTS,
  LightThemeIcon,
  SignOutIcon,
  TicketIcon,
} from './icons';

function navLinkClass({ isActive }: { isActive: boolean }) {
  return [
    'inline-flex items-center gap-1.5 rounded-control px-3 py-2 text-sm font-medium transition-colors duration-150',
    isActive ? 'bg-accent/10 text-accent' : 'text-ink-muted hover:text-ink',
  ].join(' ');
}

function mobileTabClass({ isActive }: { isActive: boolean }) {
  return [
    'flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-control px-1 py-1.5 text-[11px] leading-tight font-medium transition-colors duration-150',
    isActive ? 'text-accent' : 'text-ink-muted hover:text-ink',
  ].join(' ');
}

/** Authenticated Box Office top bar, mobile bottom tab bar, and account menu shell. */
export function AppShell() {
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const [theme, setTheme] = useState<ThemeName>(() => getCurrentTheme());

  const navItems = [
    { to: '/', label: 'Events', Icon: EventsNavIcon, end: true },
    { to: '/bookings', label: 'My bookings', Icon: BookingsNavIcon, end: false },
    ...(user?.role === 'admin'
      ? [{ to: '/admin', label: 'Admin', Icon: AdminNavIcon, end: false }]
      : []),
  ];

  const handleToggleTheme = () => {
    setTheme(toggleTheme());
  };

  const handleSignOut = () => {
    dispatch(signOut());
    dispatch(seatcraftApi.util.resetApiState());
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      <GlobalStatusLayer />
      <header className="border-b border-border bg-panel">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              viewTransition
              className="inline-flex items-center gap-2 rounded-control py-1"
            >
              <TicketIcon {...ICON_DEFAULTS} className="text-accent" />
              <span className="font-display text-3xl leading-none font-extrabold tracking-tight text-ink">
                Seatcraft
              </span>
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-1 sm:flex">
              {navItems.map(({ to, label, Icon, end }) => (
                <NavLink key={to} to={to} end={end} viewTransition className={navLinkClass}>
                  <Icon {...ICON_DEFAULTS} size={18} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                className="inline-flex min-h-11 items-center gap-2 rounded-control border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink transition-colors duration-150 hover:border-ink-muted"
              >
                <AccountIcon {...ICON_DEFAULTS} size={18} />
                <span className="max-w-36 truncate">{user?.name ?? 'Account'}</span>
              </button>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={6}
                className="z-50 min-w-56 rounded-dialog border border-border bg-panel p-1.5 shadow-dialog"
              >
                <div className="border-b border-border px-2.5 py-2 text-sm">
                  <p className="font-medium text-ink">{user?.name}</p>
                  <p className="truncate text-xs text-ink-muted">{user?.email}</p>
                  <p className="mt-1 inline-block rounded-control border border-border px-1.5 py-0.5 text-xs text-ink-muted">
                    {user?.role}
                  </p>
                </div>

                <DropdownMenu.Item
                  onSelect={handleToggleTheme}
                  className="mt-1 flex cursor-pointer items-center gap-2 rounded-control px-2.5 py-2 text-sm text-ink outline-none data-[highlighted]:bg-surface"
                >
                  {theme === 'light' ? (
                    <>
                      <DarkThemeIcon {...ICON_DEFAULTS} size={18} />
                      <span>House lights down</span>
                    </>
                  ) : (
                    <>
                      <LightThemeIcon {...ICON_DEFAULTS} size={18} />
                      <span>Matinee</span>
                    </>
                  )}
                </DropdownMenu.Item>

                <DropdownMenu.Item
                  onSelect={handleSignOut}
                  className="flex cursor-pointer items-center gap-2 rounded-control px-2.5 py-2 text-sm text-danger outline-none data-[highlighted]:bg-danger/10"
                >
                  <SignOutIcon {...ICON_DEFAULTS} size={18} />
                  <span>Sign out</span>
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 pb-24 sm:px-6 sm:pb-10">
        <Outlet />
      </main>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-panel px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:hidden"
      >
        {navItems.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} viewTransition className={mobileTabClass}>
            <Icon {...ICON_DEFAULTS} size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
