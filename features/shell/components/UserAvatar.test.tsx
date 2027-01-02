import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UserAvatar } from "./UserAvatar";

// covers: spec 0033 (the saved photo in the header)

afterEach(() => vi.unstubAllGlobals());

describe("UserAvatar", () => {
    it("shows initials without a photo", () => {
        render(<UserAvatar name="Helen Adeyemi" />);
        expect(screen.getByText("HA")).toBeInTheDocument();
    });

    it("keeps the initials when the photo cannot load", async () => {
        const images: { onerror?: () => void }[] = [];
        vi.stubGlobal(
            "Image",
            class {
                onerror?: () => void;
                constructor() {
                    images.push(this);
                }
            },
        );
        const { container } = render(
            <UserAvatar name="Helen Adeyemi" src="https://x.test/gone.png" />,
        );
        await waitFor(() => expect(images.length).toBeGreaterThan(0));
        act(() => images.forEach(image => image.onerror?.()));
        expect(screen.getByText("HA")).toBeInTheDocument();
        expect(container.querySelector("img")).not.toBeInTheDocument();
    });

    it("shows the photo in place of the initials once it has loaded", async () => {
        vi.stubGlobal(
            "Image",
            class {
                complete = true;
                naturalWidth = 1;
            },
        );
        const { container } = render(
            <UserAvatar name="Helen Adeyemi" src="https://x.test/h.png" />,
        );
        await waitFor(() =>
            expect(container.querySelector("img")).toHaveAttribute(
                "src",
                "https://x.test/h.png",
            ),
        );
        expect(screen.queryByText("HA")).not.toBeInTheDocument();
    });
});
