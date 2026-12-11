export {
  CalendarBlank as EventsNavIcon,
  Moon as DarkThemeIcon,
  Receipt as BookingsNavIcon,
  SignOut as SignOutIcon,
  SlidersHorizontal as AdminNavIcon,
  Sun as LightThemeIcon,
  Ticket as TicketIcon,
  UserCircle as AccountIcon,
  X as CloseIcon,
} from '@phosphor-icons/react';

/** Enforced stroke weight and grid across the entire Seatcraft interface. */
export const ICON_DEFAULTS = {
  weight: 'regular',
  size: 20,
  'aria-hidden': true,
} as const;
