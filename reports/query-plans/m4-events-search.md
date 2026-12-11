# Milestone 4 Query Plan Evidence (`S-12`, `C-07`, `D-03`)

- **Database**: `postgres:16-alpine` (Testcontainers, `0000_init_tables.sql` + `0001_schema_constraints.sql`)
- **Dataset**: `2,000` seeded `events` rows (`200` past + `1,800` upcoming, `ANALYZE events` executed)
- **Indexes present**: `events_pkey (id)`, `events_code_unique (code)`, `events_starts_at_idx (starts_at)`

## Verbatim `EXPLAIN (ANALYZE, BUFFERS)` Output

### Plan 1: `GET /api/events` upcoming paginated list (`events_starts_at_idx`)
```text
Limit  (cost=0.35..1.58 rows=12 width=78) (actual time=0.171..0.177 rows=12 loops=1)
  Buffers: shared hit=3
  ->  Incremental Sort  (cost=0.35..184.71 rows=1799 width=78) (actual time=0.169..0.172 rows=12 loops=1)
        Sort Key: starts_at, id
        Presorted Key: starts_at
        Full-sort Groups: 1  Sort Method: quicksort  Average Memory: 26kB  Peak Memory: 26kB
        Buffers: shared hit=3
        ->  Index Scan using events_starts_at_idx on events  (cost=0.28..103.76 rows=1799 width=78) (actual time=0.100..0.110 rows=13 loops=1)
              Index Cond: (starts_at > now())
              Buffers: shared hit=3
Planning:
  Buffers: shared hit=67
Planning Time: 1.862 ms
Execution Time: 0.810 ms
```

### Plan 2: `GET /api/events/search` upcoming + `category` + minor price range
```text
Limit  (cost=0.73..6.56 rows=12 width=78) (actual time=0.173..0.179 rows=12 loops=1)
  Buffers: shared hit=4
  ->  Incremental Sort  (cost=0.73..120.61 rows=247 width=78) (actual time=0.171..0.173 rows=12 loops=1)
        Sort Key: starts_at, id
        Presorted Key: starts_at
        Full-sort Groups: 1  Sort Method: quicksort  Average Memory: 26kB  Peak Memory: 26kB
        Buffers: shared hit=4
        ->  Index Scan using events_starts_at_idx on events  (cost=0.28..109.49 rows=247 width=78) (actual time=0.071..0.114 rows=13 loops=1)
              Index Cond: (starts_at > now())
              Filter: ((ticket_price_minor >= 80000) AND (ticket_price_minor <= 180000) AND (category = 'concert'::text))
              Rows Removed by Filter: 71
              Buffers: shared hit=4
Planning Time: 0.249 ms
Execution Time: 0.323 ms
```

### Plan 3: `GET /api/events/search` upcoming + escaped `ILIKE` substring filter
```text
Limit  (cost=4.79..57.03 rows=12 width=78) (actual time=2.082..2.088 rows=12 loops=1)
  Buffers: shared hit=18
  ->  Incremental Sort  (cost=4.79..104.91 rows=23 width=78) (actual time=2.079..2.082 rows=12 loops=1)
        Sort Key: starts_at, id
        Presorted Key: starts_at
        Full-sort Groups: 1  Sort Method: quicksort  Average Memory: 26kB  Peak Memory: 26kB
        Buffers: shared hit=18
        ->  Index Scan using events_starts_at_idx on events  (cost=0.28..103.87 rows=23 width=78) (actual time=0.073..2.020 rows=13 loops=1)
              Index Cond: (starts_at > now())
              Filter: ((name ~~* '%jazz%'::text) AND (venue ~~* '%blue note%'::text))
              Rows Removed by Filter: 837
              Buffers: shared hit=18
Planning Time: 0.522 ms
Execution Time: 2.318 ms
```

### Plan 4: `GET /api/events/search` bounded `dateFrom..dateTo` range (includes past)
```text
Limit  (cost=0.35..1.63 rows=12 width=78) (actual time=0.132..0.137 rows=12 loops=1)
  Buffers: shared hit=3
  ->  Incremental Sort  (cost=0.35..98.68 rows=920 width=78) (actual time=0.129..0.131 rows=12 loops=1)
        Sort Key: starts_at, id
        Presorted Key: starts_at
        Full-sort Groups: 1  Sort Method: quicksort  Average Memory: 26kB  Peak Memory: 26kB
        Buffers: shared hit=3
        ->  Index Scan using events_starts_at_idx on events  (cost=0.28..57.28 rows=920 width=78) (actual time=0.066..0.076 rows=13 loops=1)
              Index Cond: ((starts_at >= '2020-01-01 00:00:00+00'::timestamp with time zone) AND (starts_at <= '2027-01-10 09:30:26.27+00'::timestamp with time zone))
              Buffers: shared hit=3
Planning:
  Buffers: shared hit=9
Planning Time: 0.894 ms
Execution Time: 0.264 ms
```

## Conclusion (`D-03` Decision)
- Every paginated list/search path uses `Index Scan using events_starts_at_idx` combined with `Incremental Sort` on `(starts_at, id)` (`3`–`18` shared buffer hits, `0.264 ms`–`2.318 ms` execution time across `2,000` events).
- Adding `pg_trgm` GIN indexes (`D-03`) is **not justified** at current data scale and remains deferred.
