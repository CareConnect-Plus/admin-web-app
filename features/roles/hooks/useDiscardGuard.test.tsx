import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: nav.push }),
}));

import { useDiscardGuard } from "./useDiscardGuard";

// covers: spec 0007 AC-10 (unsaved changes ask before Cancel, an in app link,
// or a reload; nothing is asked with no changes). The Create and Edit screen
// tests cover the dialog itself; this file covers which clicks are caught.

/** A page with the guard and a set of links, exposing the dialog state. */
function Page({ dirty }: { dirty: boolean }) {
    const { dialog } = useDiscardGuard(dirty);
    return (
        <div>
            <a href="/elsewhere?tab=active#top">Roles</a>
            <a href="https://example.com/help">Help</a>
            <a href="/elsewhere" target="_blank">
                New tab
            </a>
            <a href="/export.csv" download>
                Download
            </a>
            <p>{dialog.open ? "dialog open" : "dialog closed"}</p>
        </div>
    );
}

/** Stops jsdom from trying to navigate when a link is not caught. */
function blockNavigation() {
    const stop = (event: MouseEvent) => event.preventDefault();
    document.addEventListener("click", stop);
    return () => document.removeEventListener("click", stop);
}

afterEach(() => {
    nav.push.mockReset();
});

describe("useDiscardGuard links", () => {
    it("catches a plain click on an in app link and keeps its query and hash", async () => {
        const user = userEvent.setup();
        const unblock = blockNavigation();
        const { result } = renderHook(() => useDiscardGuard(true));
        render(<a href="/elsewhere?tab=active#top">Roles</a>);

        await user.click(screen.getByRole("link", { name: "Roles" }));

        expect(result.current.dialog.open).toBe(true);
        await act(() => result.current.dialog.onConfirm());
        expect(nav.push).toHaveBeenCalledWith("/elsewhere?tab=active#top");
        unblock();
    });

    it("lets links through with no changes", async () => {
        const user = userEvent.setup();
        const unblock = blockNavigation();
        render(<Page dirty={false} />);

        await user.click(screen.getByRole("link", { name: "Roles" }));

        expect(screen.getByText("dialog closed")).toBeInTheDocument();
        unblock();
    });

    it.each([
        ["an external link", "Help"],
        ["a link that opens a new tab", "New tab"],
        ["a download link", "Download"],
    ])("lets %s through", async (_case, name) => {
        const user = userEvent.setup();
        const unblock = blockNavigation();
        render(<Page dirty />);

        await user.click(screen.getByRole("link", { name }));

        expect(screen.getByText("dialog closed")).toBeInTheDocument();
        unblock();
    });

    it("lets a modified click (open in new tab) through", async () => {
        const user = userEvent.setup();
        const unblock = blockNavigation();
        render(<Page dirty />);

        await user.keyboard("{Meta>}");
        await user.click(screen.getByRole("link", { name: "Roles" }));
        await user.keyboard("{/Meta}");

        expect(screen.getByText("dialog closed")).toBeInTheDocument();
        unblock();
    });

    it("closes the dialog without leaving when it is dismissed", async () => {
        const user = userEvent.setup();
        const unblock = blockNavigation();
        const { result } = renderHook(() => useDiscardGuard(true));
        render(<a href="/elsewhere">Roles</a>);
        await user.click(screen.getByRole("link", { name: "Roles" }));

        act(() => result.current.dialog.onOpenChange(false));

        expect(result.current.dialog.open).toBe(false);
        expect(nav.push).not.toHaveBeenCalled();
        unblock();
    });

    it("stops catching links once the changes are gone", async () => {
        const user = userEvent.setup();
        const unblock = blockNavigation();
        const { rerender } = render(<Page dirty />);

        rerender(<Page dirty={false} />);
        await user.click(screen.getByRole("link", { name: "Roles" }));

        expect(screen.getByText("dialog closed")).toBeInTheDocument();
        unblock();
    });
});

describe("useDiscardGuard leave", () => {
    it("goes straight to the page with no changes", () => {
        const { result } = renderHook(() => useDiscardGuard(false));

        act(() => result.current.leave("/roles"));

        expect(nav.push).toHaveBeenCalledWith("/roles");
        expect(result.current.dialog.open).toBe(false);
    });

    it("opens the dialog instead of leaving with changes", () => {
        const { result } = renderHook(() => useDiscardGuard(true));

        act(() => result.current.leave("/roles"));

        expect(result.current.dialog.open).toBe(true);
        expect(nav.push).not.toHaveBeenCalled();
    });
});

describe("useDiscardGuard reload", () => {
    it("asks the browser only while there are changes", () => {
        const { rerender } = renderHook(({ dirty }) => useDiscardGuard(dirty), {
            initialProps: { dirty: true },
        });
        const dirtyEvent = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(dirtyEvent);

        rerender({ dirty: false });
        const cleanEvent = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(cleanEvent);

        expect(dirtyEvent.defaultPrevented).toBe(true);
        expect(cleanEvent.defaultPrevented).toBe(false);
    });
});
