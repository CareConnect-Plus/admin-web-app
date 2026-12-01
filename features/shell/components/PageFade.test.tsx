import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const motion = vi.hoisted(() => ({ reduce: false, pathname: "/" }));
vi.mock("framer-motion", async importOriginal => ({
    ...(await importOriginal<typeof import("framer-motion")>()),
    useReducedMotion: () => motion.reduce,
}));
vi.mock("next/navigation", () => ({ usePathname: () => motion.pathname }));

import { PageFade } from "./PageFade";

// covers: spec 0004 AC-14a (the page content fades in, keyed by pathname;
// no fade under reduced motion)

function wrapperOf(text: string) {
    const wrapper = screen.getByText(text).parentElement;
    if (!wrapper) throw new Error("no wrapper");
    return wrapper;
}

beforeEach(() => {
    motion.reduce = false;
    motion.pathname = "/";
});

describe("PageFade", () => {
    it("starts the page content transparent so it can fade in", () => {
        render(
            <PageFade>
                <p>Page body</p>
            </PageFade>,
        );
        expect(wrapperOf("Page body").style.opacity).toBe("0");
    });

    it("does not fade under reduced motion", () => {
        motion.reduce = true;
        render(
            <PageFade>
                <p>Page body</p>
            </PageFade>,
        );
        expect(wrapperOf("Page body").style.opacity).toBe("");
    });

    it("remounts the content when the pathname changes", () => {
        const { rerender } = render(
            <PageFade>
                <p>Page body</p>
            </PageFade>,
        );
        const before = wrapperOf("Page body");

        motion.pathname = "/reports";
        rerender(
            <PageFade>
                <p>Page body</p>
            </PageFade>,
        );

        expect(wrapperOf("Page body")).not.toBe(before);
    });
});
