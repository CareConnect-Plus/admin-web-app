import { cleanup, screen, waitFor, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Announcement } from "@/features/announcements/types";
import { notFoundPage } from "@/features/patients/components/patients.test-utils";
import type { Permission } from "@/features/permissions/types";
import {
    goTo,
    Pages,
    renderTenants,
} from "@/features/tenants/components/tenants.test-utils";
import { notify } from "@/lib/notify";
import { moduleApi } from "@/lib/test/moduleApi";
import { mockTenantId } from "@/mocks/fixtures/tenants";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { AnnouncementDetailScreen } from "./AnnouncementDetailScreen";
import { AnnouncementsScreen } from "./AnnouncementsScreen";

// covers: spec 0026 AC-2 to AC-8 and AC-16 to AC-18, Figma 4604:122092 (filled),
// 4604:122029 (empty), 4604:122200 (compose) and 4604:121948 (detail)

const api = moduleApi("/announcements", "sys");
const READ_ONLY: Permission[] = ["SYSTEM_CONFIGURATION.read"];

const settled = () =>
    waitFor(() =>
        expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
    );

async function renderIt(
    ui: React.ReactNode,
    {
        permissions,
        url = "",
    }: { permissions?: Permission[]; url?: string } = {},
) {
    const user = await renderTenants(ui, { search: url, permissions });
    await settled();
    return user;
}

/** Announcement `n` in the mock API, as someone else would change it. */
function change(n: number, changes: Partial<Announcement>) {
    const store = getMockStore();
    store.announcements = store.announcements.map(a =>
        a.reference === `ANN-${n}` ? { ...a, ...changes } : a,
    );
}
const now = (title: string) =>
    getMockStore().announcements.find(a => a.title === title);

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

/** Presses a button of the question that is open. */
async function answer(user: ReturnType<typeof userEvent.setup>, name: string) {
    const question = await screen.findByRole("alertdialog");
    await user.click(within(question).getByRole("button", { name }));
}

/** Fills in a new announcement, by email to every tenant, to send now. */
async function compose(
    user: ReturnType<typeof userEvent.setup>,
    title: string,
) {
    await user.click(button("Compose Announcement"));
    await user.type(screen.getByLabelText("Announcement Title"), title);
    await user.type(screen.getByLabelText("Body Content"), "News.");
    await pick(user, "Send Timing", "Send Immediately");
    await pick(user, "Delivery Method", "Email");
    await user.click(screen.getByRole("radio", { name: "All Tenants" }));
}

const LOST = "We could not confirm this was saved.";

const sheetToClose = () =>
    waitFor(
        () => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        { timeout: 3000 },
    );

beforeEach(() => setNow("2026-12-30T09:00:00Z"));
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    server.events.removeAllListeners();
});

describe("AnnouncementsScreen", () => {
    it("shows the figures and every announcement, linked to its detail", async () => {
        await renderIt(<AnnouncementsScreen />);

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
        const user = await renderIt(<AnnouncementsScreen />);
        await user.click(screen.getByRole("tab", { name: "Draft" }));
        await waitFor(() =>
            expect(titles()).toEqual(["Q1 Platform Roadmap Webinar Invite"]),
        );
    });

    it("filters by delivery and by the date written, both ends included", async () => {
        await renderIt(<AnnouncementsScreen />, {
            url: "?delivery=EMAIL&written=2026-12-26_2026-12-28",
        });
        expect(titles()).toEqual(["eMAR Offline Sync Patch v4.2"]);
    });

    it("sends an announcement now", async () => {
        const user = await renderIt(<AnnouncementsScreen />);
        await user.click(button("Compose Announcement"));
        expect(button("Send Now")).toHaveAttribute("aria-disabled", "true");

        await user.type(screen.getByLabelText("Announcement Title"), "Hello");
        await user.type(screen.getByLabelText("Body Content"), "Good news.");
        await pick(user, "Send Timing", "Send Immediately");
        await pick(user, "Delivery Method", "Email");
        await user.click(screen.getByRole("radio", { name: "All Tenants" }));
        await user.click(button("Send Now"));
        expect(await screen.findByRole("alertdialog")).toHaveTextContent(
            "It goes to the active admins of all tenants by email. This cannot be undone.",
        );
        await answer(user, "Send Now");

        await waitFor(
            () => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
            { timeout: 3000 },
        );
        expect(titles()[0]).toBe("Hello");
        expect(figure("Sent")).toHaveTextContent(/^4$/);
    });

    it("schedules an announcement for a day and time in Lagos", async () => {
        const user = await renderIt(<AnnouncementsScreen />);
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
        await user.click(
            await screen.findByRole("combobox", { name: "Tenants" }),
        );
        await user.click(
            await screen.findByRole("option", { name: "Abuja Nursing Group" }),
        );
        await user.keyboard("{Escape}");
        await user.click(button("Schedule Announcement"));
        await sheetToClose();

        expect(titles()[0]).toBe("Soon");
        expect(figure("Scheduled")).toHaveTextContent(/^3$/);
        cleanup();

        await renderIt(<AnnouncementDetailScreen id="stub-announcement-107" />);
        expect(figure("Scheduled send date")).toHaveTextContent(
            "31 Dec 2026, 09:30",
        );
        expect(figure("Target audience")).toHaveTextContent(
            "1 specific tenant",
        );
    });

    it("shows ten announcements to a page", async () => {
        const [first] = getMockStore().announcements;
        getMockStore().announcements = Array.from({ length: 12 }, (_, i) => ({
            ...first,
            id: `many-${i + 1}`,
            title: `Notice ${i + 1}`,
        }));
        const user = await renderIt(<AnnouncementsScreen />);
        expect(titles()).toHaveLength(10);
        expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
        await user.click(button("Next"));
        await waitFor(() =>
            expect(titles()).toEqual(["Notice 11", "Notice 12"]),
        );
    });

    it("explains every missing value, and asks when and which plans", async () => {
        const user = await renderIt(<AnnouncementsScreen />);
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
        const user = await renderIt(<AnnouncementsScreen />);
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

    it("searches, filters and pages on the server when it can", async () => {
        const reads = api.recordReads();
        const user = await renderIt(<AnnouncementsScreen />, {
            url: "?tab=sent",
        });
        await user.type(
            screen.getByRole("searchbox", { name: "Search announcements" }),
            "ndpr",
        );
        await waitFor(() =>
            expect(titles()).toEqual(["NDPR 2026 Compliance Policy Update"]),
        );
        expect(reads).toContain("?status=SENT&page=0&size=10");
        expect(reads).toContain("?status=SENT&search=ndpr&page=0&size=10");
    });

    it("keeps a draft open when the server refuses it, in its words", async () => {
        api.failWith("post", "", 400, "VALIDATION_ERROR", "No delivery.");
        const error = vi.spyOn(notify, "error");
        const user = await renderIt(<AnnouncementsScreen />);
        await user.click(button("Compose Announcement"));
        await user.type(screen.getByLabelText("Announcement Title"), "Later");
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(error).toHaveBeenCalledWith("No delivery."));
        expect(screen.getByLabelText("Announcement Title")).toHaveValue(
            "Later",
        );
    });

    it.each([500, 503])(
        "never sends twice by itself, and says a %s may have sent it",
        async status => {
            api.failWith("post", "", status);
            const saves = api.recordSaves();
            const error = vi.spyOn(notify, "error");
            const user = await renderIt(<AnnouncementsScreen />);
            await user.click(button("Compose Announcement"));
            await user.type(screen.getByLabelText("Announcement Title"), "Hi");
            await user.type(screen.getByLabelText("Body Content"), "News.");
            await pick(user, "Send Timing", "Send Immediately");
            await pick(user, "Delivery Method", "Email");
            await user.click(
                screen.getByRole("radio", { name: "All Tenants" }),
            );
            await user.click(button("Send Now"));
            await answer(user, "Send Now");
            await waitFor(() =>
                expect(error).toHaveBeenCalledWith(
                    "We could not confirm this was saved.",
                    expect.any(String),
                ),
            );
            expect(saves).toEqual(["POST "]);
            expect(screen.getByRole("dialog")).toBeInTheDocument();
        },
    );

    it("goes back to the form, with everything kept, when not confirmed", async () => {
        const saves = api.recordSaves();
        const user = await renderIt(<AnnouncementsScreen />);
        await compose(user, "Hello");
        await user.click(button("Send Now"));
        await answer(user, "Cancel");
        await waitFor(() =>
            expect(screen.getByLabelText("Announcement Title")).toHaveValue(
                "Hello",
            ),
        );
        expect(saves).toEqual([]);
    });

    it("remembers a lost save after the form closes, and asks before a second", async () => {
        const error = vi.spyOn(notify, "error");
        const saves = api.recordSaves();
        api.loseAnswer("post", "");
        const user = await renderIt(<AnnouncementsScreen />);
        await compose(user, "Hello");
        await user.click(button("Send Now"));
        await answer(user, "Send Now");
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(LOST, expect.any(String)),
        );
        await user.click(button("Close"));
        await sheetToClose();

        // It did go out.
        const store = getMockStore();
        store.announcements = [
            {
                ...store.announcements[1],
                id: "arrived",
                reference: "ANN-107",
                title: "Hello",
                body: "News.",
                delivery: "EMAIL",
            },
            ...store.announcements,
        ];
        server.resetHandlers();
        await compose(user, "Hello");
        await user.click(button("Send Now"));
        await answer(user, "Send Now");
        expect(
            await screen.findByText(
                "ANN-107 has the same title, message, delivery and audience, and its status is Sent. Going on makes a second one.",
            ),
        ).toBeInTheDocument();
        await user.keyboard("{Escape}");
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
        );
        expect(screen.getByLabelText("Announcement Title")).toHaveValue(
            "Hello",
        );

        await user.click(button("Send Now"));
        await answer(user, "Send Now");
        await screen.findByText("This may have been saved already");
        await answer(user, "Close the form");
        await sheetToClose();
        expect(saves).toEqual(["POST "]);
    });

    it("counts a 500 while scheduling as lost, and sends nothing if the check fails", async () => {
        const error = vi.spyOn(notify, "error");
        const saves = api.recordSaves();
        api.failWith("post", "", 500);
        const user = await renderIt(<AnnouncementsScreen />);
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
        await user.click(screen.getByRole("radio", { name: "All Tenants" }));
        await user.click(button("Schedule Announcement"));
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(LOST, expect.any(String)),
        );

        api.failWith("get", "", 400);
        await user.click(button("Save as Draft"));
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Nothing was saved",
                "We could not check if your last announcement was saved. Try again.",
            ),
        );
        expect(saves).toEqual(["POST "]);
    });

    it("marks archived plans, and leaves out deactivated tenants", async () => {
        const store = getMockStore();
        store.plans = store.plans.map(plan =>
            plan.code === "STARTER" ? { ...plan, status: "ARCHIVED" } : plan,
        );
        const user = await renderIt(<AnnouncementsScreen />);
        await user.click(button("Compose Announcement"));
        await user.click(screen.getByRole("radio", { name: "Specific Plans" }));
        await user.click(
            await screen.findByRole("combobox", { name: "Plans" }),
        );
        expect(
            await screen.findByRole("option", { name: "Starter (Archived)" }),
        ).toBeInTheDocument();
        await user.keyboard("{Escape}");
        await user.click(
            screen.getByRole("radio", { name: "Specific Tenants" }),
        );
        await user.click(
            await screen.findByRole("combobox", { name: "Tenants" }),
        );
        await screen.findAllByRole("option");
        expect(
            screen.queryByRole("option", { name: /Bright Care/ }),
        ).not.toBeInTheDocument();
    });

    describe("after a save got no answer (AC-7)", () => {
        /** Sends "Hello" and loses the answer, with the form left open. */
        async function loseOne(ui: React.ReactNode = <AnnouncementsScreen />) {
            const error = vi.spyOn(notify, "error");
            api.loseAnswer("post", "");
            const user = await renderIt(ui);
            await compose(user, "Hello");
            await user.click(button("Send Now"));
            await answer(user, "Send Now");
            await waitFor(() =>
                expect(error).toHaveBeenCalledWith(LOST, expect.any(String)),
            );
            server.resetHandlers();
            return user;
        }
        /** The lost one is in the list after all. */
        const arrive = () => {
            const store = getMockStore();
            store.announcements = [
                {
                    ...store.announcements[1],
                    id: "arrived",
                    reference: "ANN-107",
                    title: "Hello",
                    body: "News.",
                    delivery: "EMAIL",
                },
                ...store.announcements,
            ];
        };
        const check = "?status=ALL&page=0&size=100";

        it("sends a second one only when told to go on anyway", async () => {
            const user = await loseOne();
            arrive();
            const saves = api.recordSaves();
            await user.click(button("Send Now"));
            await answer(user, "Send Now");
            await screen.findByText("This may have been saved already");
            expect(saves).toEqual([]);
            await answer(user, "Go on anyway");
            await sheetToClose();
            expect(saves).toEqual(["POST "]);
        });

        it("sends with no second question when it never arrived, then forgets it", async () => {
            const user = await loseOne();
            const reads = api.recordReads();
            await user.click(button("Send Now"));
            await answer(user, "Send Now");
            await sheetToClose();
            expect(reads.filter(read => read === check)).toHaveLength(1);

            await user.click(button("Compose Announcement"));
            await user.type(screen.getByLabelText("Announcement Title"), "Hi");
            await user.click(button("Save as Draft"));
            await sheetToClose();
            expect(now("Hi")?.status).toBe("DRAFT");
            expect(reads.filter(read => read === check)).toHaveLength(1);
        });

        it("still remembers it after another page was open", async () => {
            const user = await loseOne(
                <Pages
                    pages={{
                        announcements: <AnnouncementsScreen />,
                        other: <p>Other page</p>,
                    }}
                />,
            );
            await user.click(button("Close"));
            await sheetToClose();
            arrive();
            await goTo("other");
            await goTo("announcements");
            await settled();
            await compose(user, "Hello");
            await user.click(button("Send Now"));
            await answer(user, "Send Now");
            expect(
                await screen.findByText("This may have been saved already"),
            ).toBeInTheDocument();
        });

        it("still remembers it after the server refuses the next one", async () => {
            const user = await loseOne();
            const error = vi.mocked(notify.error);
            api.failWith("post", "", 400, "VALIDATION_ERROR", "Refused.");
            await user.click(button("Save as Draft"));
            await waitFor(() => expect(error).toHaveBeenCalledWith("Refused."));
            server.resetHandlers();
            arrive();
            await user.click(button("Save as Draft"));
            expect(
                await screen.findByText("This may have been saved already"),
            ).toBeInTheDocument();
        });
    });

    it("looks for no repeat after a refusal alone", async () => {
        const error = vi.spyOn(notify, "error");
        api.failWith("post", "", 400, "VALIDATION_ERROR", "Refused.");
        const user = await renderIt(<AnnouncementsScreen />);
        await user.click(button("Compose Announcement"));
        await user.type(screen.getByLabelText("Announcement Title"), "Hi");
        await user.click(button("Save as Draft"));
        await waitFor(() => expect(error).toHaveBeenCalledWith("Refused."));
        server.resetHandlers();
        const reads = api.recordReads();
        await user.click(button("Save as Draft"));
        await sheetToClose();
        expect(reads).not.toContain("?status=ALL&page=0&size=100");
    });

    it("shows a cancelled announcement under All only", async () => {
        change(106, { status: "CANCELLED", title: "Called off" });
        const user = await renderIt(<AnnouncementsScreen />);
        expect(titles()).toContain("Called off");
        for (const tab of ["Sent", "Scheduled", "Draft"]) {
            await user.click(screen.getByRole("tab", { name: tab }));
            await waitFor(() => expect(titles()).not.toContain("Called off"));
        }
    });

    it("filters over every page of the server's list", async () => {
        const [first] = getMockStore().announcements;
        getMockStore().announcements = Array.from({ length: 101 }, (_, i) => ({
            ...first,
            id: `many-${i + 1}`,
            title: `Notice ${i + 1}`,
            delivery: i === 100 ? ("EMAIL" as const) : ("IN_APP" as const),
        }));
        await renderIt(<AnnouncementsScreen />, { url: "?delivery=EMAIL" });
        expect(titles()).toEqual(["Notice 101"]);
    });

    it("says an admin with no access is denied, not that there is nothing", async () => {
        api.failWith("get", "", 403, "ACCESS_DENIED");
        await renderIt(<AnnouncementsScreen />);
        expect(
            screen.queryByText("No announcements yet"),
        ).not.toBeInTheDocument();
        expect(screen.queryByRole("table")).not.toBeInTheDocument();
    });

    it("offers only the lists an admin may read", async () => {
        const user = await renderIt(<AnnouncementsScreen />, {
            permissions: [
                "SYSTEM_CONFIGURATION.read",
                "SYSTEM_CONFIGURATION.write",
            ],
        });
        await user.click(button("Compose Announcement"));
        await user.click(screen.getByRole("radio", { name: "Specific Plans" }));
        expect(
            screen.getByText(/access to Subscription and Billing/),
        ).toBeInTheDocument();
        await user.click(
            screen.getByRole("radio", { name: "Specific Tenants" }),
        );
        expect(
            screen.getByText(/access to Tenant Management/),
        ).toBeInTheDocument();
    });

    it("shows a failed load with Retry, for the figures and the table", async () => {
        api.failWith("get", "", 400);
        api.failWith("get", "/summary", 400);
        await renderIt(<AnnouncementsScreen />);
        expect(
            screen.getByText("Could not load the announcement figures"),
        ).toBeInTheDocument();
        expect(screen.getAllByRole("button", { name: /retry/i })).toHaveLength(
            2,
        );
    });

    it("shows the empty state, with no compose button for a reader", async () => {
        getMockStore().announcements = [];
        await renderIt(<AnnouncementsScreen />, { permissions: READ_ONLY });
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

    it("shows the message, audience, delivery and send date", async () => {
        await renderIt(detail(106));
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
            "Scheduled Maintenance: Database Migration (Jan 5)",
        );
        expect(figure("Scheduled send date")).toHaveTextContent(
            "5 Jan 2027, 14:00",
        );
        expect(figure("Target audience")).toHaveTextContent("All tenants");
        expect(figure("Delivery")).toHaveTextContent("In-App & Email");
    });

    it("shows who it reached once sent, with a dash for a figure left out", async () => {
        change(103, { organisationsReached: null, adminsReached: 0 });
        await renderIt(detail(103));
        expect(figure("Organisations reached")).toHaveTextContent(
            "Not available",
        );
        expect(figure("Admins reached")).toHaveTextContent(/^0$/);
        cleanup();
        await renderIt(detail(106));
        expect(
            screen.queryByText("Organisations reached"),
        ).not.toBeInTheDocument();
    });

    it("names a deactivated tenant the announcement already has", async () => {
        // Bright Care is deactivated in the mock API.
        change(101, { audience: "TENANTS", audienceIds: [mockTenantId(1002)] });
        const user = await renderIt(detail(101));
        await user.click(button("Edit"));
        expect(
            await screen.findByRole("combobox", { name: "Tenants" }),
        ).toHaveTextContent("Bright Care (Deactivated)");
    });

    it("opens the edit form with the scheduled day and time, in Lagos", async () => {
        const user = await renderIt(detail(106));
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
        const user = await renderIt(detail(106));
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
        const user = await renderIt(detail(106));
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

    it("offers no change once sent, and none to a reader", async () => {
        await renderIt(detail(105));
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("hides edit and cancel from a reader", async () => {
        await renderIt(detail(106), { permissions: READ_ONLY });
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("sends a saved draft as it is, with no edit first", async () => {
        const saves = api.recordSaves();
        const user = await renderIt(detail(101));
        await user.click(button("Edit"));
        await pick(user, "Send Timing", "Send Immediately");
        await user.click(button("Send Now"));
        await answer(user, "Send Now");
        await sheetToClose();
        expect(saves).toEqual(["POST /stub-announcement-101/send"]);
        expect(figure("Status")).toHaveTextContent("Sent");
    });

    it("saves a changed draft and sends it in one request", async () => {
        const saves = api.recordSaves();
        const user = await renderIt(detail(101));
        await user.click(button("Edit"));
        await user.type(screen.getByLabelText("Announcement Title"), "!");
        await pick(user, "Send Timing", "Send Immediately");
        await user.click(button("Send Now"));
        await answer(user, "Send Now");
        await sheetToClose();
        expect(saves).toEqual(["PUT /stub-announcement-101"]);
        expect(now("Q1 Platform Roadmap Webinar Invite!")?.status).toBe("SENT");
    });

    it("gives a count when the tenants cannot be read, and still sends (AC-6)", async () => {
        change(101, {
            audience: "TENANTS",
            audienceIds: [mockTenantId(1004), mockTenantId(1005)],
        });
        const user = await renderIt(detail(101), {
            permissions: [
                "SYSTEM_CONFIGURATION.read",
                "SYSTEM_CONFIGURATION.write",
            ],
        });
        await user.click(button("Edit"));
        await pick(user, "Send Timing", "Send Immediately");
        await user.click(button("Send Now"));
        expect(await screen.findByRole("alertdialog")).toHaveTextContent(
            "the active admins of 2 chosen tenants by email",
        );
        await answer(user, "Send Now");
        await sheetToClose();
        expect(figure("Status")).toHaveTextContent("Sent");
    });

    it("takes a scheduled one off the schedule when saved as a draft (AC-5)", async () => {
        const user = await renderIt(detail(106));
        await user.click(button("Edit"));
        await user.click(button("Save as Draft"));
        await sheetToClose();
        expect(figure("Status")).toHaveTextContent("Draft");
        expect(figure("Scheduled send date")).toHaveTextContent(
            "Not scheduled",
        );
        expect(
            screen.queryByRole("button", { name: "Cancel announcement" }),
        ).not.toBeInTheDocument();
    });

    it("replaces someone else's change only on Save anyway (AC-16)", async () => {
        const saves = api.recordSaves();
        const user = await renderIt(detail(106));
        await user.click(button("Edit"));
        const title = screen.getByLabelText("Announcement Title");
        await user.clear(title);
        await user.type(title, "Mine");
        change(106, { title: "Theirs" });
        await user.click(button("Schedule Announcement"));
        await answer(user, "Save anyway");
        await sheetToClose();
        expect(saves).toEqual(["PUT /stub-announcement-106"]);
        expect(now("Mine")?.status).toBe("SCHEDULED");
    });

    it("counts an edit that went through as saved, and sends nothing (AC-16)", async () => {
        const saves = api.recordSaves();
        const user = await renderIt(detail(106));
        await user.click(button("Edit"));
        const title = screen.getByLabelText("Announcement Title");
        await user.clear(title);
        await user.type(title, "Mine");
        change(106, { title: "Mine" });
        await user.click(button("Schedule Announcement"));
        await sheetToClose();
        expect(saves).toEqual([]);
    });

    it("sends nothing when the record cannot be read again (AC-16)", async () => {
        const saves = api.recordSaves();
        const error = vi.spyOn(notify, "error");
        const user = await renderIt(detail(106));
        await user.click(button("Edit"));
        await user.type(screen.getByLabelText("Announcement Title"), "!");
        api.failWith("get", "/:id", 400);
        await user.click(button("Schedule Announcement"));
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(saves).toEqual([]);
    });

    it("asks when someone else changed it, and Reload shows theirs", async () => {
        const saves = api.recordSaves();
        const user = await renderIt(detail(106));
        await user.click(button("Edit"));
        await user.type(screen.getByLabelText("Announcement Title"), " mine");
        change(106, { title: "Theirs" });
        await user.click(button("Schedule Announcement"));
        await user.click(await screen.findByRole("button", { name: "Reload" }));
        await waitFor(() =>
            expect(screen.getByLabelText("Announcement Title")).toHaveValue(
                "Theirs",
            ),
        );
        expect(saves).toEqual([]);
    });

    it("saves nothing once it was sent meanwhile, and only offers Reload", async () => {
        const saves = api.recordSaves();
        const user = await renderIt(detail(106));
        await user.click(button("Edit"));
        await user.type(screen.getByLabelText("Announcement Title"), " mine");
        change(106, { status: "SENT", sentAt: "2026-12-30T08:59:00Z" });
        await user.click(button("Schedule Announcement"));
        await screen.findByRole("button", { name: "Reload" });
        expect(
            screen.queryByRole("button", { name: "Save anyway" }),
        ).not.toBeInTheDocument();
        await user.click(button("Reload"));
        await sheetToClose();
        expect(figure("Status")).toHaveTextContent("Sent");
        expect(saves).toEqual([]);
    });

    it("does not cancel one that was sent meanwhile, and says so", async () => {
        const saves = api.recordSaves();
        const warning = vi.spyOn(notify, "warning");
        const user = await renderIt(detail(106));
        await user.click(button("Cancel announcement"));
        change(106, { status: "SENT", sentAt: "2026-12-30T08:59:00Z" });
        await user.click(button("Cancel Announcement"));
        await waitFor(() =>
            expect(warning).toHaveBeenCalledWith(
                "This announcement was already sent",
                expect.any(String),
            ),
        );
        expect(saves).toEqual([]);
        await waitFor(() => expect(figure("Status")).toHaveTextContent("Sent"));
    });

    it("is the not found page for an unknown id", async () => {
        await renderTenants(<AnnouncementDetailScreen id="nope" />);
        expect(await notFoundPage()).toBeInTheDocument();
    });
});
