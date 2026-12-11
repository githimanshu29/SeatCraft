import { z } from 'zod';

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 50;

function coercePositiveIntQuery(defaultValue: number) {
  return z.preprocess(
    (value) => {
      if (value === undefined) {
        return defaultValue;
      }
      if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed.length === 0 ? Number.NaN : Number(trimmed);
      }
      return value;
    },
    z.number({ error: 'Must be an integer' }).int({ error: 'Must be an integer' }),
  );
}

export const paginationQuerySchema = z.object({
  page: coercePositiveIntQuery(DEFAULT_PAGE).pipe(
    z.number().min(1, { error: 'page must be at least 1' }),
  ),
  pageSize: coercePositiveIntQuery(DEFAULT_PAGE_SIZE).pipe(
    z
      .number()
      .min(1, { error: 'pageSize must be at least 1' })
      .max(MAX_PAGE_SIZE, { error: `pageSize must be at most ${MAX_PAGE_SIZE}` }),
  ),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}
