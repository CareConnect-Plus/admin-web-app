<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Stack

The app is a Next.js 16.2.12 admin dashboard using React 19.2.4, TypeScript strict mode, Tailwind CSS 4, and shadcn/ui components built on Base UI. Redux Toolkit manages client state and TanStack React Query manages server data. The package manager is Yarn 1.

## Build approach

<TBD, set by /scope>

## Commands

Run `yarn install` before opening the bundled Next.js guides under `node_modules/next/dist/docs`. Use `yarn dev` for the dev server, `yarn build` for a production build, `yarn start` to serve that build, `yarn lint` for ESLint, and `yarn format` for Prettier. There is no test script yet.

## Rules

Use the `@/` alias for project imports. App Router pages stay server components by default, and interactive files opt in with `"use client"`. Keep Redux slices in `features/<area>/reducer/` and register them in `redux/store.ts`. Use `useAppDispatch` and `useAppSelector` from `redux/hook.ts` in components. Put shared UI primitives in `components/ui`, wire them with `cn` from `lib/utils.ts`, and style them with the Tailwind theme tokens in `app/globals.css`. Prettier uses four spaces, double quotes, and the Tailwind class sorting plugin.
