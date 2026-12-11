import * as Tabs from '@radix-ui/react-tabs';
import { CreateAccountForm, SignInForm } from './AuthForms';

/** Unauthenticated box-office landing screen with ruled blank ticket and auth tabs. */
export function SignedOutPage() {
  return (
    <main className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-5xl items-center gap-8 px-4 py-8 sm:px-6 md:grid-cols-[1.1fr_1fr] md:gap-12">
      <section className="order-2 space-y-6 md:order-1">
        <div className="space-y-3">
          <h1 className="font-display text-5xl leading-none font-extrabold tracking-tight text-ink">
            Seatcraft
          </h1>
          <p className="max-w-[48ch] text-base text-ink-muted">
            Browse upcoming shows, check live seat availability, and hold tickets at the box office.
          </p>
        </div>

        <figure
          aria-hidden="true"
          className="max-w-md rounded-dialog border border-border bg-panel p-5"
        >
          <div className="grid grid-cols-[1fr_auto] gap-4 border-b border-dashed border-border pb-4">
            <div className="space-y-3">
              <div className="h-3.5 w-2/3 rounded-control border border-border/80 bg-surface" />
              <div className="h-3 w-1/2 rounded-control border border-border/80 bg-surface" />
            </div>
            <div className="h-10 w-10 rounded-control border border-border/80 bg-surface" />
          </div>
          <div className="mt-4 flex items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="h-2.5 w-24 rounded-control border border-border/70 bg-surface" />
              <div className="h-2.5 w-16 rounded-control border border-border/70 bg-surface" />
            </div>
            <div className="h-6 w-20 rounded-control border border-border/80 bg-surface" />
          </div>
        </figure>
      </section>

      <section className="order-1 rounded-dialog border border-border bg-panel p-6 sm:p-8 md:order-2">
        <Tabs.Root defaultValue="sign-in">
          <Tabs.List
            aria-label="Account access"
            className="mb-6 grid grid-cols-2 border-b border-border"
          >
            <Tabs.Trigger
              value="sign-in"
              className="border-b-2 border-transparent py-2.5 text-sm font-medium text-ink-muted data-[state=active]:border-accent data-[state=active]:text-ink"
            >
              Sign in
            </Tabs.Trigger>
            <Tabs.Trigger
              value="create-account"
              className="border-b-2 border-transparent py-2.5 text-sm font-medium text-ink-muted data-[state=active]:border-accent data-[state=active]:text-ink"
            >
              Create account
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="sign-in">
            <SignInForm />
          </Tabs.Content>
          <Tabs.Content value="create-account">
            <CreateAccountForm />
          </Tabs.Content>
        </Tabs.Root>
      </section>
    </main>
  );
}
