import type { EventDto } from '../../lib/types';

export interface BookEventDialogProps {
  event: EventDto | null;
  onClose: () => void;
}

/** Compile-only booking dialog stub replaced during P8 GREEN. */
export function BookEventDialog(_props: BookEventDialogProps) {
  return null;
}
