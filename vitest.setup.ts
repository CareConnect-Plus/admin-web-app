import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { createElement } from "react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";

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

// Vitest imports a static image as a plain path with no blur data, which
// `next/image` rejects. Render a plain <img> instead, keeping src and alt.
vi.mock("next/image", () => ({
    default: ({
        src,
        alt,
        className,
    }: {
        src: string | { src: string };
        alt: string;
        className?: string;
    }) =>
        createElement("img", {
            src: typeof src === "string" ? src : src.src,
            alt,
            className,
        }),
}));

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
