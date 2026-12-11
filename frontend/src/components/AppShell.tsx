import { Outlet } from 'react-router';

/** Compile-only AppShell stub replaced during P4 GREEN. */
export function AppShell() {
  return (
    <div>
      <header>Seatcraft</header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
