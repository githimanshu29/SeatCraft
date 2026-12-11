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
          className="relative max-w-md overflow-hidden rounded-dialog border border-border bg-panel"
        >
          <div className="grid grid-cols-[1fr_7.5rem]">
            <div className="space-y-4 border-r border-dashed border-border p-5">
              <div className="flex items-start gap-3">
                <div className="h-8 w-8 shrink-0 border border-border/80" />
                <div className="flex-1 space-y-2.5 pt-1.5">
                  <div className="h-px w-full bg-border" />
                  <div className="h-px w-3/4 bg-border/80" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-1">
                <div className="h-px bg-border/75" />
                <div className="h-px bg-border/75" />
              </div>
            </div>
            <div className="flex flex-col justify-between p-4">
              <div className="ml-auto h-6 w-12 border border-border/80" />
              <div className="space-y-1.5">
                <div className="h-px w-full bg-border" />
                <div className="h-px w-2/3 bg-border/70" />
              </div>
            </div>
          </div>
          <span className="pointer-events-none absolute -top-2 right-[7.5rem] h-4 w-4 translate-x-1/2 rounded-full border border-border bg-surface" />
          <span className="pointer-events-none absolute -bottom-2 right-[7.5rem] h-4 w-4 translate-x-1/2 rounded-full border border-border bg-surface" />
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
