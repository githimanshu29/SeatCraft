/** Root application shell displaying the Box Office Seatcraft wordmark. */
export function App() {
  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="border-b border-border bg-panel">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <svg
              aria-hidden="true"
              className="h-5 w-5 text-accent"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 7a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v2a1.5 1.5 0 0 0 0 3v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2a1.5 1.5 0 0 0 0-3V7Z" />
              <path d="M12.5 6.5v7" strokeDasharray="1.5 2" />
            </svg>
            <span className="font-display text-3xl leading-none font-extrabold tracking-tight text-ink">
              Seatcraft
            </span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <p className="max-w-[65ch] text-base text-ink-muted">
          Box office schedule and ticket reservations.
        </p>
      </main>
    </div>
  );
}
