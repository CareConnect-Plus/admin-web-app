import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ChatMessage } from "@/features/communication/types";

import { useKeepPlace } from "./useKeepPlace";

// covers: spec 0016 AC-9, AC-11, AC-12 (the place you are reading)

/*
 * jsdom has no layout, so each message is 50px high here, in a region that
 * shows 100px.
 */
const ROW = 50;
const VIEW = 100;
beforeEach(() => {
    const rows = (region: Element) =>
        region.querySelectorAll("[data-message]").length;
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(
        function (this: HTMLElement) {
            return (
                [...(this.parentElement?.children ?? [])].indexOf(this) * ROW
            );
        },
    );
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(
        function (this: Element) {
            return rows(this) * ROW;
        },
    );
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(VIEW);
});
afterEach(() => void vi.restoreAllMocks());

const follow = { current: false };
/** Messages `from` down to `to`, newest first. */
const range = (from: number, to: number) =>
    Array.from({ length: from - to + 1 }, (_, i) => ({
        id: `m${from - i}`,
    })) as ChatMessage[];

function List({ messages }: { messages: ChatMessage[] }) {
    const { regionRef, remember } = useKeepPlace(messages, follow);
    return (
        <div
            ref={regionRef}
            role="region"
            aria-label="Messages"
            onScroll={remember}
        >
            {messages.toReversed().map(({ id }) => (
                <p key={id} data-message={id}>
                    {id}
                </p>
            ))}
        </div>
    );
}
const region = () => screen.getByRole("region");
const scrollTo = (top: number) => {
    region().scrollTop = top;
    fireEvent.scroll(region());
};

beforeEach(() => void (follow.current = false));

describe("useKeepPlace", () => {
    it("opens at the newest message", () => {
        render(<List messages={range(20, 11)} />);
        expect(region().scrollTop).toBe(10 * ROW);
    });

    it("moves down by what older messages added above", () => {
        const { rerender } = render(<List messages={range(20, 11)} />);
        scrollTo(60);
        rerender(<List messages={range(20, 7)} />);
        expect(region().scrollTop).toBe(60 + 4 * ROW);
    });

    it("stays still when a message arrives below", () => {
        const { rerender } = render(<List messages={range(20, 11)} />);
        scrollTo(60);
        rerender(<List messages={range(22, 11)} />);
        expect(region().scrollTop).toBe(60);
    });

    it("follows a new message while you are at the end", () => {
        const { rerender } = render(<List messages={range(20, 11)} />);
        scrollTo(10 * ROW - VIEW);
        rerender(<List messages={range(21, 11)} />);
        expect(region().scrollTop).toBe(11 * ROW);
    });

    it("goes to the message you just sent, once", () => {
        const { rerender } = render(<List messages={range(20, 11)} />);
        scrollTo(60);
        follow.current = true;
        rerender(<List messages={range(21, 11)} />);
        expect(region().scrollTop).toBe(11 * ROW);

        scrollTo(60);
        rerender(<List messages={range(22, 11)} />);
        expect(region().scrollTop).toBe(60);
    });
});
