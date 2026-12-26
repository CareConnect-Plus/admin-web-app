import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A router whose `replace` updates what useSearchParams returns, so opening a
// conversation re-renders like the real App Router.
const nav = vi.hoisted(() => ({
    search: "",
    listeners: new Set<() => void>(),
}));

vi.mock("next/navigation", async () => {
    const React = await import("react");
    return {
        usePathname: () => "/communication/messages",
        useRouter: () => ({
            replace: (url: string) => {
                nav.search = url.split("?")[1] ?? "";
                nav.listeners.forEach(listener => listener());
            },
        }),
        useSearchParams: () => {
            const search = React.useSyncExternalStore(
                listener => {
                    nav.listeners.add(listener);
                    return () => nav.listeners.delete(listener);
                },
                () => nav.search,
            );
            return new URLSearchParams(search);
        },
    };
});

import { login, logout } from "@/features/auth/reducer/authSlice";
import { MessagesScreen } from "@/features/communication/components/messages/MessagesScreen";
import { TestProviders } from "@/lib/test/TestProviders";
import { notify } from "@/lib/notify";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { store } from "@/redux/store";

// covers: spec 0015 (Internal Messaging: empty state, list tabs and search,
// unread, the thread, sending, Archive, New Message; write controls only
// with Communication write)

function renderScreen(
    screenEl: React.ReactNode = <MessagesScreen />,
    email = "support@careconnect.test",
) {
    store.dispatch(login(stubAdminUser(email)));
    render(<TestProviders store={store}>{screenEl}</TestProviders>);
}

beforeEach(() => {
    nav.search = "";
});

afterEach(() => {
    cleanup();
    store.dispatch(logout());
    vi.restoreAllMocks();
});

const list = () => screen.getByRole("tabpanel");
const row = (name: string) =>
    within(list()).getByRole("button", { name: new RegExp(name) });

describe("MessagesScreen", () => {
    it("shows the Figma empty state with New Message when there are no conversations", () => {
        renderScreen(<MessagesScreen conversations={[]} />);

        expect(
            screen.getByRole("heading", { name: "No conversation yet" }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "New Message" }),
        ).toBeInTheDocument();
    });

    it("lists conversations newest first with the count and Select a conversation", () => {
        renderScreen();

        const header = screen.getByRole("heading", {
            name: "Messages",
        }).parentElement!;
        expect(within(header).getByText("5")).toBeInTheDocument();
        const names = within(list())
            .getAllByRole("button")
            .map(b => b.textContent);
        expect(names[0]).toMatch(/Grace Okonkwo.*2 hrs ago/);
        expect(names).toHaveLength(5);
        expect(
            screen.getByRole("heading", { name: "Select a conversation" }),
        ).toBeInTheDocument();
        expect(screen.getByLabelText("Message")).toBeDisabled();
    });

    it("filters by Unread and Archived, and by search", async () => {
        const user = userEvent.setup();
        renderScreen();

        await user.click(screen.getByRole("tab", { name: "Unread" }));
        await user.keyboard("{Enter}");
        expect(within(list()).getAllByRole("button")).toHaveLength(2);

        await user.click(screen.getByRole("tab", { name: "Archived" }));
        await user.keyboard("{Enter}");
        expect(row("Musa Ibrahim")).toBeInTheDocument();

        await user.click(screen.getByRole("tab", { name: "All" }));
        await user.keyboard("{Enter}");
        await user.type(
            screen.getByRole("searchbox", { name: "Search conversations" }),
            "supervisor",
        );
        expect(
            within(list())
                .getAllByRole("button")
                .map(b => b.textContent),
        ).toEqual([
            expect.stringMatching(/Regina Nwosu/),
            expect.stringMatching(/Janet Adewale/),
        ]);
    });

    it("opens a conversation, marks it read and shows the thread", async () => {
        const user = userEvent.setup();
        renderScreen();

        expect(row("Sola Aderomoye")).toHaveTextContent("Unread");
        await user.click(row("Sola Aderomoye"));

        expect(nav.search).toBe("c=c-sola");
        expect(
            screen.getByRole("heading", { level: 2, name: "Sola Aderomoye" }),
        ).toBeInTheDocument();
        expect(row("Sola Aderomoye")).not.toHaveTextContent("Unread");
        expect(row("Sola Aderomoye")).toHaveAttribute("aria-current", "true");
        expect(
            screen.getAllByText("Thank you. I’ll be ready when Grace arrives.")
                .length,
        ).toBeGreaterThan(0);
    });

    it("shows the typing indicator and sends a message with Enter", async () => {
        const user = userEvent.setup();
        nav.search = "c=c-grace";
        renderScreen();

        expect(screen.getByText("Grace Okonkwo is typing")).toBeInTheDocument();
        const composer = screen.getByLabelText("Message Grace Okonkwo");
        await user.type(composer, "Cover is confirmed for 6pm.{Enter}");

        expect(
            await screen.findByText("Cover is confirmed for 6pm.", {
                selector: "p",
            }),
        ).toBeInTheDocument();
        // In the thread and on the conversation row.
        expect(screen.getAllByText("Just now")).toHaveLength(2);
        expect(composer).toHaveValue("");
        expect(
            screen.queryByText("Grace Okonkwo is typing"),
        ).not.toBeInTheDocument();
    });

    it("says to write a message before sending an empty one", async () => {
        const user = userEvent.setup();
        nav.search = "c=c-regina";
        renderScreen();

        await user.click(screen.getByRole("button", { name: "Send message" }));
        expect(
            await screen.findByText("Write a message first"),
        ).toBeInTheDocument();
    });

    it("archives a conversation and restores it", async () => {
        const user = userEvent.setup();
        const success = vi.spyOn(notify, "success");
        nav.search = "c=c-regina";
        renderScreen();

        await user.click(screen.getByRole("button", { name: "Archive" }));
        expect(success).toHaveBeenCalledWith(
            "Conversation archived",
            "Regina Nwosu moved to Archived.",
        );
        expect(
            within(list()).queryByRole("button", { name: /Regina Nwosu/ }),
        ).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Unarchive" }));
        expect(row("Regina Nwosu")).toBeInTheDocument();
    });

    it("starts a new conversation from the New Message panel", async () => {
        const user = userEvent.setup();
        const success = vi.spyOn(notify, "success");
        renderScreen();

        await user.click(screen.getByRole("button", { name: "New message" }));
        const sheet = screen.getByRole("dialog", { name: "New Message" });
        expect(
            within(sheet)
                .getAllByRole("radio")
                .map(r => r.closest("label")!.textContent),
        ).toEqual([
            expect.stringMatching(/Regina Nwosu/),
            expect.stringMatching(/Sola Aderomoye/),
            expect.stringMatching(/Grace Okonkwo/),
        ]);

        await user.click(
            within(sheet).getByRole("button", { name: "Send message" }),
        );
        expect(
            await within(sheet).findByText("Choose a recipient"),
        ).toBeInTheDocument();

        await user.type(
            within(sheet).getByRole("searchbox", { name: "Recipient" }),
            "kemi",
        );
        await user.click(
            within(sheet).getByRole("radio", { name: /Kemi Bankole/ }),
        );
        await user.type(
            within(sheet).getByLabelText("Message"),
            "Welcome to the team!",
        );
        await user.click(
            within(sheet).getByRole("button", { name: "Send message" }),
        );

        expect(
            await screen.findByRole("heading", {
                level: 2,
                name: "Kemi Bankole",
            }),
        ).toBeInTheDocument();
        expect(success).toHaveBeenCalledWith(
            "Message sent",
            "Your message to Kemi Bankole was sent.",
        );
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("hides every write control from a read only admin", async () => {
        const user = userEvent.setup();
        renderScreen(<MessagesScreen />, "readonly@careconnect.test");

        expect(
            screen.queryByRole("button", { name: "New message" }),
        ).not.toBeInTheDocument();
        await user.click(row("Regina Nwosu"));
        expect(
            screen.queryByRole("button", { name: "Archive" }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByLabelText("Message Regina Nwosu"),
        ).not.toBeInTheDocument();
    });
});
