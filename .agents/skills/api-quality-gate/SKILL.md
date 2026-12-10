---
name: api-quality-gate
description: Checklist applied to every backend endpoint before it is called done: contract, auth, validation, errors, tests. Use when finishing or reviewing any API endpoint.
---
# API quality gate

For the endpoint under review, answer each item with evidence (test name or file:line). Any "no" blocks completion.

1. Route, method and body/response shape match `docs/01-architecture.md` section 5 and the PDF wording exactly.
2. Authentication: 401 `UNAUTHENTICATED` for missing, malformed, expired, tampered token; deleted user -> 401.
3. Authorization: role comes from the DB. Admin-only routes return 403 `FORBIDDEN` for `user`. Ownership checks done in SQL or service, not in the controller.
4. Validation: every field has type, range, length. Boundary values tested (min, max, min-1, max+1). Strict integers where the PDF says whole number.
5. Errors: only codes from the catalogue in the architecture doc; envelope includes `requestId`; no stack/SQL leakage (assert in a test).
6. Status codes follow the table; 201 only when a row was created; 204 has an empty body.
7. State changes are inside a transaction when more than one write is involved; failure leaves the database unchanged (asserted by reading rows back).
8. Query shape: no N+1 (one query for list + joins), paginated, bounded `pageSize`.
9. Security tests exist: mass-assignment (`role`, `price`, `total`, `status`), SQL metacharacters, oversized payload (413), wrong content-type.
10. Logging: request id present, no secrets in logs (assert redaction once).
11. Docs: endpoint row in README API table updated with an example request/response from a real run.
