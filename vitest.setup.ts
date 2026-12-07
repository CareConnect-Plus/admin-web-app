import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";

import { clearSession } from "@/lib/api/session";
import { server } from "@/mocks/node";
import { resetMockStore } from "@/mocks/store";

// jsdom has no matchMedia. The app shell (drawer breakpoint) and framer
// motion (reduced motion) read it, so stub one that never matches.
if (typeof window !== "undefined" && !window.matchMedia) {
    window.matchMedia = (query: string): MediaQueryList => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
    });
}

// Spec 0006 AC-22: every group's handlers answer the tests. A request with no
// handler fails the test. Force a failure with `server.use(...)`.
beforeAll(() => {
    server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
    cleanup();
    server.resetHandlers();
    resetMockStore();
    clearSession();
    // Some files run in the node environment, which has no storage.
    if (typeof window !== "undefined") {
        window.sessionStorage.clear();
        window.localStorage.clear();
    }
});

afterAll(() => {
    server.close();
});
