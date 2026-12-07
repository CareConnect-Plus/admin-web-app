# lib/api

The backend contract and the bridge from wire types to domain types. Governed by
[spec 0005](../../docs/specs/0005-domain-types-api-contracts/index.md).

## Files

- `openapi.json`: the committed snapshot of the dev server's OpenAPI document.
  Refresh it only with `yarn api:pull`, then review the diff as a backend
  change.
- `openapi.d.ts`: generated from the snapshot by `yarn api:types`. Never edit it
  by hand. Prettier and ESLint both skip it.
- `types.ts`: `Schema<Name>`, `Domain`, `Input`, and the shared primitives
  (`Portal`, `IsoDateTime`, `IsoDate`, the id aliases, `Page<T>`, `ApiError`,
  `KNOWN_ERROR_CODES`).
- `types.test.ts`: type tests, checked by `tsc --noEmit`.

## Conventions

- After `yarn api:pull`, run `yarn api:types` and commit both files together.
  `scripts/pull-openapi.test.ts` fails if `openapi.d.ts` drifts from the
  snapshot.
- Build every domain type for a typed endpoint from `Schema<"...">`: responses
  through `Domain<T, Nullable, Overrides>`, request bodies through
  `Input<T, Overrides>`. Never write a free standing object type for them. Both
  helpers are shallow, so override nested fields.
- Each response type gets a test that its `keyof` equals the wire schema's, so a
  renamed or removed field breaks `yarn test`.
- Endpoints whose responses are untyped maps (KYC, certificates, competencies,
  shifts, care plans, command center) get no shared type here; those features
  define their own.
- Field limits live in `lib/limits.ts` as `LIMITS`, never as literals in forms.
  `lib/limits.test.ts` checks each against the snapshot's `maxLength`.
- Domain types live beside their feature: `features/<area>/types.ts`. Status
  unions are an `as const` array plus its type, labelled with `humanizeEnum`
  from `lib/format.ts`.

_Drafted by /sync from the introducing change, worth a quick human pass._
