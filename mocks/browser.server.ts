/*
 * Stands in for `msw/browser` in server bundles (see `next.config.ts`). MSW
 * publishes no Node build of its browser entry, yet Turbopack still resolves
 * `mocks/browser.ts` for the server render of `ApiProvider`. The worker only
 * starts in an effect, so this never runs.
 */
export function setupWorker(): never {
    throw new Error("The MSW browser worker cannot start on the server.");
}
