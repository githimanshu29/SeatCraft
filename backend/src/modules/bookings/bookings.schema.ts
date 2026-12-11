import { z } from 'zod';

/** Request body validation schema for POST /api/events/:id/book (compile-only RED stub). */
export const bookTicketsBodySchema = z.unknown();

export type BookTicketsBody = {
  tickets: number;
};
