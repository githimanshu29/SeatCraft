import type { BookingDto, EventCategory } from '../../lib/types';

export interface TicketStubProps {
  booking: BookingDto;
  category?: EventCategory;
  animatePrint?: boolean;
  showBookingsLink?: boolean;
  onClose?: () => void;
}

/** Compile-only perforated ticket stub replaced during P8 GREEN. */
export function TicketStub(_props: TicketStubProps) {
  return <div>Not implemented</div>;
}
