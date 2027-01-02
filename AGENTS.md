<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Stack

The app is a Next.js 16.4.6 admin dashboard using React 19.2.4, TypeScript strict mode, Tailwind CSS 4, and shadcn/ui components built on Base UI. Redux Toolkit manages client state and TanStack React Query manages server data. The package manager is Yarn 1.

## Build approach

Tracer Bullet: prove one real thread through every layer first, then thicken it one strand at a time, each end to end (from the scope header in `docs/scope/index.md`).

## Commands

Run `yarn install` before opening the bundled Next.js guides under `node_modules/next/dist/docs`. Use `yarn dev` for the dev server, `yarn build` for a production build, `yarn start` to serve that build, `yarn lint` for ESLint, and `yarn format` for Prettier. Use `yarn test` to run the Vitest suite (Testing Library on jsdom); tests sit beside their source as `*.test.ts` or `*.test.tsx`. Use `yarn api:pull` to refresh the backend contract snapshot and `yarn api:types` to regenerate its types (see [lib/api/AGENTS.md](lib/api/AGENTS.md)).

## Rules

Use the `@/` alias for project imports. App Router pages stay server components by default, and interactive files opt in with `"use client"`. Keep Redux slices in `features/<area>/reducer/` and register them in `redux/store.ts`. Use `useAppDispatch` and `useAppSelector` from `redux/hook.ts` in components. Put shared UI primitives in `components/ui`, wire them with `cn` from `lib/utils.ts`, and style them with the Tailwind theme tokens in `app/globals.css`. Prettier uses four spaces, double quotes, and the Tailwind class sorting plugin.

- Design system: build all UI to `docs/design.md`; token values live in `app/globals.css`.
- Show toasts only through `notify` from `lib/notify.ts`.
- Build forms with the Formik fields in `components/form/`, driven by a controller hook in `features/<area>/hooks/use<Name>Controller.ts`.
- Before a save that could overwrite someone else's change, read the record again with `readFresh`, then ask with `useClash` (`hooks/useClash.ts`) and `ClashDialog`. Save nothing if that read fails (specs 0029 and 0031).
- Send a save or decision on a shared record through `lib/saving.ts` (`sendOnce`, `decide`, `checkClash`), which never sends again after a lost answer. Finance passes `money: true`, so any 5xx counts as lost, and sends whatever must not repeat through `useRun` (`features/finance/hooks/useRun.ts`) (specs 0010 and 0011).
- Until the API exists, mark every stubbed line with a `// STUB:` comment so it is easy to find and replace.
- Call the backend only through `apiClient` (`lib/api/client.ts`), from the browser; server components never call the API. Each feature keeps typed calls in `features/<area>/api/<area>Api.ts` and its key factory and query options in `<area>Queries.ts` (spec 0006).
- Each endpoint group has MSW handlers in `mocks/handlers/<group>.ts`, switched to real by `NEXT_PUBLIC_API_REAL`. A handler gets its caller from `mockCaller` (`mocks/caller.ts`), never by checking the token itself, so it works with mocked and real `auth`. For a new tenant module, build on `tenantGroup` (`mocks/tenantGroup.ts`, used by clinical and finance), which does this and checks the permission. Mark error codes the backend has not confirmed with `// ASSUMED:`.
- Protected pages go under `app/(admin)/`, need an entry in `ROUTE_PERMISSIONS` (`features/permissions/routes.ts`), and wrap write controls in `<Can>`. Permissions hide controls, they never disable them. See [features/permissions/AGENTS.md](features/permissions/AGENTS.md).
- The React Compiler is on (`reactCompiler` in `next.config.ts`), so write plain code without `useMemo`, `useCallback` or `memo`. Keep them only in a file the compiler skips (today: `try/finally`, TanStack Table, a `react-hooks` eslint suppression); remove a suppression rather than add one. Vitest does not run the compiler.

## Agent skills

- Declined: React Compiler (`babel-plugin-react-compiler`) skills

## Context files

- [features/permissions/AGENTS.md](features/permissions/AGENTS.md): permission catalog, `can()`, `<Can>`, the route guard, and how to add a protected page.
- [lib/api/AGENTS.md](lib/api/AGENTS.md): the OpenAPI snapshot, generated types, `Domain` and `Input`, and where domain types and field limits live.
