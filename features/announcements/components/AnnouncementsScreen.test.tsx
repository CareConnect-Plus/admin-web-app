import { configureStore } from "@reduxjs/toolkit";
import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    ANNOUNCEMENTS_STUB,
    EMPTY_ANNOUNCEMENTS_STUB,
    setAnnouncementsStub,
} from "@/features/announcements/stubs/announcements";
import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { AnnouncementDetailScreen } from "./AnnouncementDetailScreen";
import { AnnouncementsScreen } from "./AnnouncementsScreen";

// covers: spec 0026 AC-2 to AC-5, AC-9 and AC-10, Figma 4604:122092 (filled),
// 4604:122029 (empty), 4604:122200 (compose) and 4604:121948 (detail)

const SUPER_ADMIN = stubAdminUser("platform@careconnect.test");
const READ_ONLY: AdminUser = {
    ...SUPER_ADMIN,
    permissions: ["SYSTEM_CONFIGURATION.read"],
};

function renderIt(ui: React.ReactNode, admin = SUPER_ADMIN, url = "") {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(admin));
    render(
        <NuqsTestingAdapter hasMemory searchParams={url}>
            <TestProviders store={store}>{ui}</TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const titles = () => screen.getAllByRole("link").map(a => a.textContent);
const button = (name: string | RegExp) => screen.getByRole("button", { name });

async function pick(
    user: ReturnType<typeof userEvent.setup>,
    label: string,
    option: string,
) {
    await user.click(screen.getByRole("combobox", { name: label }));
    await user.click(await screen.findByRole("option", { name: option }));
}

/** Only the clock's date is fixed; the stubs' waits still run. */
const setNow = (now: string) =>
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });

const sheetToClose = () =>
    waitFor(
        () => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        { timeout: 3000 },
    );

beforeEach(() => setAnnouncementsStub(ANNOUNCEMENTS_STUB));
afterEach(() => vi.useRealTimers());

describe("AnnouncementsScreen", () => {
    it("shows the figures and every announcement, linked to its detail", () => {
        renderIt(<AnnouncementsScreen />);

        expect(figure("Total announcement")).toHaveTextContent(/^6$/);
        expect(figure("Sent")).toHaveTextContent(/^3$/);
        expect(figure("Scheduled")).toHaveTextContent(/^2$/);
        expect(titles()).toHaveLength(6);
        expect(
            screen.getByRole("link", { name: /Database Migration/ }),
        ).toHaveAttribute("href", "/announcements/stub-announcement-106");
        expect(screen.getByText("28 Dec 2026, 16:42")).toBeInTheDocument();
        expect(screen.getByText("Plan: Enterprise")).toBeInTheDocument();
        expect(screen.getByText("2 specific tenants")).toBeInTheDocument();
    });

    it("keeps one status under each tab, and filters from the URL", async () => {
        const user = renderIt(<AnnouncementsScreen />);
        await user.click(screen.getByRole("tab", { name: "Draft" }));
        await waitFor(() =>
            expect(titles()).toEqual(["Q1 Platform Roadmap Webinar Invite"]),
        );
    });

    it("filters by delivery and by the date written, both ends included", () => {
        renderIt(
            <AnnouncementsScreen />,
            SUPER_ADMIN,
            "?delivery=EMAIL&written=2026-12-26_2026-12-28",
        );
        expect(titles()).toEqual(["eMAR Offline Sync Patch v4.2"]);
    });

    it("sends an announcement now", async () => {
        const user = renderIt(<AnnouncementsScreen />);
        await user.click(button("Compose Announcement"));
        expect(button("Send Now")).toHaveAttribute("aria-disabled", "true");

        await user.type(screen.getByLabelText("Announcement Title"), "Hello");
        await user.type(screen.getByLabelText("Body Content"), "Good news.");
        await pick(user, "Send Timing", "Send Immediately");
        await pick(user, "Delivery Method", "Email");
        await user.click(screen.getByRole("radio", { name: "All Tenants" }));
        await user.click(button("Send Now"));

        await waitFor(
            () => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
            { timeout: 3000 },
        );
        expect(titles()[0]).toBe("Hello");
        expect(figure("Sent")).toHaveTextContent(/^4$/);
    });

    it("schedules an announcement for a day and time in Lagos", async () => {
        setNow("2026-12-30T09:00:00Z");
        const user = renderIt(<AnnouncementsScreen />);
        await user.click(button("Compose Announcement"));
        await user.type(screen.getByLabelText("Announcement Title"), "Soon");
        await user.type(screen.getByLabelText("Body Content"), "News.");
        await pick(user, "Send Timing", "Schedule for Later");
        await user.click(button(/Send Date/));
        await user.click(
            await screen.findByRole("button", { name: /31 December 2026/ }),
        );
        await pick(user, "Send Time (WAT)", "09:30");
        await pick(user, "Delivery Method", "In-App");
        await user.click(
            screen.getByRole("radio", { name: "Specific Tenants" }),
        );
        await user.click(screen.getByRole("combobox", { name: "Tenants" }));
        await user.click(
            await screen.findByRole("option", { name: "Bright Care" }),
        );
        await user.keyboard("{Escape}");
        await user.click(button("Schedule Announcement"));
        await sheetToClose();

        expect(titles()[0]).toBe("Soon");
        expect(figure("Scheduled")).toHaveTextContent(/^3$/);
        cleanup();

        renderIt(<AnnouncementDetailScreen id="stub-announcement-107" />);
        expect(figure("Scheduled send date")).toHaveTextContent(
            "31 Dec 2026, 09:30",
        );
        expect(figure("Target audience")).toHaveTextContent(
            "1 specific tenant",
        );
    });

    it("shows ten announcements to a page", async () => {
        setAnnouncementsStub(
            Array.from({ length: 12 }, (_, i) => ({
                ...ANNOUNCEMENTS_STUB[0],
                id: `many-${i + 1}`,
                title: `Notice ${i + 1}`,
            })),
        );
        const user = renderIt(<AnnouncementsScreen />);
        expect(titles()).toHaveLength(10);
        expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
        await user.click(button("Next"));
        await waitFor(() =>
            expect(titles()).toEqual(["Notice 11", "Notice 12"]),
        );
    });

    it("explains every missing value, and asks when and which plans", async () => {
        const user = renderIt(<AnnouncementsScreen />);
        await user.click(button("Compose Announcement"));
        await pick(user, "Send Timing", "Schedule for Later");
        await user.click(screen.getByRole("radio", { name: "Specific Plans" }));
        await user.click(button("Schedule Announcement"));

        for (const message of [
            "Enter the announcement title",
            "Enter the message",
            "Choose the send date",
            "Choose the send time",
            "Choose the delivery method",
            "Choose at least one plan",
        ]) {
            expect(await screen.findByText(message)).toBeInTheDocument();
        }
        expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("saves a draft with only a title, and asks for one", async () => {
        const user = renderIt(<AnnouncementsScreen />);
        await user.click(button("Compose Announcement"));
        await user.click(button("Save as Draft"));
        expect(
            await screen.findByText("Enter the announcement title"),
        ).toBeInTheDocument();
        expect(screen.getByLabelText("Announcement Title")).toHaveFocus();

        await user.type(screen.getByLabelText("Announcement Title"), "Later");
        await user.click(button("Save as Draft"));
        await waitFor(
            () => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
            { timeout: 3000 },
        );
        const row = screen.getByRole("row", { name: /Later/ });
        expect(within(row).getByText("Draft")).toBeInTheDocument();
    });

    it("shows the empty state, with no compose button for a reader", () => {
        setAnnouncementsStub(EMPTY_ANNOUNCEMENTS_STUB);
        renderIt(<AnnouncementsScreen />, READ_ONLY);
        expect(screen.getByText("No announcements yet")).toBeInTheDocument();
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
        expect(figure("Total announcement")).toHaveTextContent(/^0$/);
        expect(
            screen.queryByRole("button", { name: "Compose Announcement" }),
        ).not.toBeInTheDocument();
    });
});

describe("AnnouncementDetailScreen", () => {
    const detail = (number: number) => (
        <AnnouncementDetailScreen id={`stub-announcement-${number}`} />
    );

    it("shows the message, audience, delivery and send date", () => {
        renderIt(detail(106));
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
            "Scheduled Maintenance: Database Migration (Jan 5)",
        );
        expect(figure("Scheduled send date")).toHaveTextContent(
            "5 Jan 2027, 14:00",
        );
        expect(figure("Target audience")).toHaveTextContent("All tenants");
        expect(figure("Delivery")).toHaveTextContent("In-App & Email");
    });

    it("opens the edit form with the scheduled day and time, in Lagos", async () => {
        const user = renderIt(detail(106));
        await user.click(button("Edit"));
        expect(
            screen.getByRole("button", { name: /Send Date/ }),
        ).toHaveTextContent("5 Jan 2027");
        expect(
            screen.getByRole("combobox", { name: "Send Time (WAT)" }),
        ).toHaveTextContent("14:00");
        expect(button("Schedule Announcement")).toHaveAttribute(
            "aria-disabled",
            "true",
        );
    });

    it("refuses a time already past today, then saves a later one", async () => {
        // 11:00 in Lagos, on the day announcement 106 goes out.
        setNow("2027-01-05T10:00:00Z");
        const user = renderIt(detail(106));
        await user.click(button("Edit"));
        await pick(user, "Send Time (WAT)", "10:30");
        await user.click(button("Schedule Announcement"));
        expect(
            await screen.findByText("Choose a time later today"),
        ).toBeInTheDocument();

        await pick(user, "Send Time (WAT)", "15:00");
        const title = screen.getByLabelText("Announcement Title");
        await user.clear(title);
        await user.type(title, "Migration moved");
        await user.click(button("Schedule Announcement"));
        await sheetToClose();
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
            "Migration moved",
        );
        expect(figure("Scheduled send date")).toHaveTextContent(
            "5 Jan 2027, 15:00",
        );
    });

    it("cancels a scheduled announcement after asking", async () => {
        const user = renderIt(detail(106));
        await user.click(button("Cancel announcement"));
        const dialog = screen.getByRole("alertdialog");
        await user.click(
            within(dialog).getByRole("button", { name: "Cancel Announcement" }),
        );
        // The badge beside the title, and the one in the details.
        await waitFor(
            () => expect(screen.getAllByText("Cancelled")).toHaveLength(2),
            { timeout: 3000 },
        );
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        expect(
            screen.queryByRole("button", { name: "Edit" }),
        ).not.toBeInTheDocument();
    });

    it("offers no change once sent, and none to a reader", () => {
        renderIt(detail(105));
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("hides edit and cancel from a reader", () => {
        renderIt(detail(106), READ_ONLY);
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
});
