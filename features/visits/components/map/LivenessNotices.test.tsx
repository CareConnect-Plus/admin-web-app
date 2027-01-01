import * as React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { LivenessNotices } from "@/features/visits/components/map/LivenessNotices";
import type { MapPin } from "@/features/visits/types";

// covers: spec 0017 AC-14 (the strip itself: words, keyboard, screen reader)

const visit = (visitId: string, name: string | null) =>
    ({
        visitId,
        carer: name ? { id: visitId, name, avatarUrl: null } : null,
    }) as MapPin;
const SARAH = visit("1", "Sarah Eze");
const DANIEL = visit("2", "Daniel Obi");

function Strip({
    initial,
    onOpen = () => {},
}: {
    initial: MapPin[];
    onOpen?: (visit: MapPin) => void;
}) {
    const [notices, setNotices] = React.useState(initial);
    return (
        <LivenessNotices
            notices={notices}
            onOpen={onOpen}
            onDismiss={id =>
                setNotices(now => now.filter(v => v.visitId !== id))
            }
        />
    );
}

describe("LivenessNotices", () => {
    it("shows nothing but keeps the announcer ready with no notices", () => {
        render(<Strip initial={[]} />);
        expect(screen.queryByRole("region")).not.toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(screen.getByRole("log")).toBeEmptyDOMElement();
    });

    it("says 'A carer' when the visit names none", () => {
        render(<Strip initial={[visit("1", null)]} />);
        expect(screen.getByRole("listitem")).toHaveTextContent(
            "Liveness concern: A carer needs attention.",
        );
    });

    it("tells a screen reader which carer each button is for", () => {
        render(<Strip initial={[SARAH, DANIEL]} />);
        const [first, second] = screen.getAllByRole("listitem");
        for (const name of ["Open", "Dismiss"]) {
            expect(
                within(first).getByRole("button", { name }),
            ).toHaveAccessibleDescription(/Sarah Eze/);
            expect(
                within(second).getByRole("button", { name }),
            ).toHaveAccessibleDescription(/Daniel Obi/);
        }
    });

    it("hands the chosen visit to onOpen, by keyboard", async () => {
        const user = userEvent.setup();
        const onOpen = vi.fn();
        render(<Strip initial={[SARAH, DANIEL]} onOpen={onOpen} />);

        await user.tab();
        await user.tab();
        await user.tab();
        expect(
            screen.getAllByRole("button", { name: "Open" })[1],
        ).toHaveFocus();
        await user.keyboard("{Enter}");
        expect(onOpen).toHaveBeenCalledExactlyOnceWith(DANIEL);
    });

    it("dismisses one notice and keeps the keyboard's place", async () => {
        const user = userEvent.setup();
        render(<Strip initial={[SARAH, DANIEL]} />);

        await user.click(screen.getAllByRole("button", { name: "Dismiss" })[0]);
        expect(screen.getByRole("listitem")).toHaveTextContent("Daniel Obi");
        expect(
            screen.getByRole("region", { name: "Liveness notices" }),
        ).toHaveFocus();
    });

    it("folds only past three, yet announces every one", () => {
        const names = ["Ada", "Bola", "Chidi", "Dayo"];
        const all = names.map((name, n) => visit(String(n), name));
        const { unmount } = render(<Strip initial={all.slice(0, 3)} />);
        expect(screen.queryByText(/^and /)).not.toBeInTheDocument();
        unmount();

        render(<Strip initial={all} />);
        expect(screen.getAllByRole("listitem")).toHaveLength(3);
        expect(
            screen.getByRole("button", { name: "and 1 more" }),
        ).toBeInTheDocument();
        for (const name of names)
            expect(screen.getByRole("log")).toHaveTextContent(name);
    });
});
