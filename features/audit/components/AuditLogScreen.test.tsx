import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuditEvent, AuditRecord } from "@/features/audit/types";
import {
    button,
    choose,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { downloadBlob } from "@/lib/csv";
import { moduleApi } from "@/lib/test/moduleApi";
import { mockAdminId } from "@/mocks/fixtures/admins";
import { MOCK_AUDIT_LOG } from "@/mocks/fixtures/audit";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { AuditLogScreen } from "./AuditLogScreen";

// covers: spec 0020 AC-1 to AC-12, on `/sys/audit-logs`. Figma 4604:120011,
// 4604:120092 and 4604:119950

vi.mock("next/navigation", () => ({
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/csv", async importOriginal => ({
    ...(await importOriginal<typeof import("@/lib/csv")>()),
    downloadBlob: vi.fn(),
}));
const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const { failWith, loseAnswer, recordReads } = moduleApi("/audit-logs", "sys");
const directory = moduleApi("/admins", "sys");

const SUPER_ADMIN = "platform@careconnect.test";
/** A failed read is tried again after a second. */
const AFTER_RETRY = { timeout: 4000 };
const PAGE = "page=0&size=6";
const FIRST = MOCK_AUDIT_LOG[0];
const NNEKA = mockAdminId(6); // Deactivated.
const NOBODY = "b0000000-0000-4000-8000-000000000001";
const REFUSED = "You don't have access to this.";

const start = (search = "") =>
    renderPatients(<AuditLogScreen />, { email: SUPER_ADMIN, search });
async function open(search = "") {
    const user = await start(search);
    // An open record hides the page behind it.
    await screen.findByRole("table", { name: "Audit events", hidden: true });
    await settled();
    return user;
}
const rows = () =>
    within(screen.getByRole("table", { name: "Audit events" }))
        .getAllByRole("row")
        .slice(1);
const filter = (name: string) => screen.queryByRole("combobox", { name });
/** The list reads only: no record, filter values or export. */
const listReads = (reads: string[]) => reads.filter(read => read[0] === "?");

/** The tab becomes visible again, which reads again. */
const comeBack = () =>
    act(async () => {
        window.dispatchEvent(new Event("visibilitychange"));
        document.dispatchEvent(new Event("visibilitychange"));
    });

const answerList = (items: Partial<AuditEvent>[]) =>
    server.use(
        http.get("*/api/v1/admin/sys/audit-logs", () =>
            HttpResponse.json({
                items,
                page: 0,
                size: 6,
                totalItems: items.length,
                totalPages: items.length ? 1 : 0,
            }),
        ),
    );
const answerRecord = (record: Partial<AuditRecord>) =>
    server.use(
        http.get("*/api/v1/admin/sys/audit-logs/:id", () =>
            HttpResponse.json(record),
        ),
    );

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-30T12:00Z") });
});
afterEach(() => {
    server.events.removeAllListeners();
    vi.useRealTimers();
});

describe("the log", () => {
    it("opens on all time, newest first, six a page, with a link to each record", async () => {
        const reads = recordReads();
        await open();

        expect(listReads(reads)).toEqual([`?${PAGE}`]);
        expect(rows()).toHaveLength(6);
        expect(rows()[0]).toHaveTextContent("28 Dec 2026, 16:42");
        expect(rows()[0]).toHaveTextContent("Threshold change");
        expect(rows()[1]).toHaveTextContent("Apex Domiciliary Care (TEN-1011)");
        expect(
            screen.getByRole("link", { name: "View AUD-90412" }),
        ).toHaveAttribute("href", `/audit?record=${FIRST.event.id}`);
        expect(screen.getByText("Page 1 of 10")).toBeInTheDocument();
    });

    it("never shows a raw id, and copes with fields the API leaves out", async () => {
        const { id, reference, at, event } = FIRST.event;
        const bare = { reference, at, event };
        answerList([
            {
                ...bare,
                id,
                entity: "ADMIN",
                entityName: "Ada",
                entityId: NNEKA,
            },
            { ...bare, id: NOBODY, entity: "TENANT", entityId: NNEKA },
            { ...bare, id: NNEKA },
        ]);
        await open();

        expect(screen.getByText("Ada")).toBeInTheDocument();
        expect(screen.getByText("Tenant")).toBeInTheDocument();
        expect(rows()[2]).toHaveTextContent("Entity not recorded");
        expect(document.body).not.toHaveTextContent(NNEKA);
    });

    it("shows the empty log with Reset and paging greyed out", async () => {
        answerList([]);
        await start();

        expect(
            await screen.findByText("No audit events yet"),
        ).toBeInTheDocument();
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
        for (const name of ["Reset", "Previous", "Next"])
            expect(button(name)).toHaveAttribute("aria-disabled", "true");
    });

    it("reads again when you come back to the tab", async () => {
        const reads = recordReads();
        await open();
        await comeBack();
        await waitFor(() => expect(listReads(reads)).toHaveLength(2));
    });

    it("offers Retry when it cannot be read", async () => {
        loseAnswer("get", "");
        const user = await start();
        const retry = await screen.findByRole(
            "button",
            { name: "Retry" },
            AFTER_RETRY,
        );
        server.resetHandlers();
        await user.click(retry);
        expect(await screen.findByText("Page 1 of 10")).toBeInTheDocument();
        expect(rows()).toHaveLength(6);
    });

    it("is replaced by the refusal when access is removed, and stops asking", async () => {
        await open(`?record=${FIRST.event.id}`);
        failWith("get", "", 403, "PERMISSION_DENIED");
        await comeBack();

        expect(await screen.findByText(REFUSED)).toBeInTheDocument();
        expect(screen.queryByText("Threshold change")).toBeNull();
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(screen.queryByRole("button", { name: "Export CSV" })).toBeNull();

        const reads = recordReads();
        await comeBack();
        expect(reads).toEqual([]);
    });

    it.each([
        ["the record", `/${FIRST.event.id}`],
        ["the export", "/export"],
    ])("is replaced when %s is refused", async (what, path) => {
        failWith("get", path, 403, "PERMISSION_DENIED");
        // The export reads the log again, which is then refused too.
        const user =
            what === "the export"
                ? await open()
                : await start(`?record=${FIRST.event.id}`);
        if (what === "the export") {
            failWith("get", "", 403, "PERMISSION_DENIED");
            await user.click(button("Export CSV"));
        }
        expect(await screen.findByText(REFUSED)).toBeInTheDocument();
        // The whole page, not only the drawer over it.
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(screen.queryByRole("table", { hidden: true })).toBeNull();
        expect(downloadBlob).not.toHaveBeenCalled();
    });

    it("keeps its rows when a later read fails, and says they may be old", async () => {
        const user = await open();
        loseAnswer("get", "");
        await comeBack();
        const notice = await screen.findByText(
            "This page could not refresh",
            undefined,
            AFTER_RETRY,
        );
        expect(rows()).toHaveLength(6);

        server.resetHandlers();
        await user.click(button("Retry"));
        await waitFor(() => expect(notice).not.toBeInTheDocument());
    });

    it("pages on the server, and comes back from a page past the end", async () => {
        const reads = recordReads();
        const user = await open("?audit_page=99");
        expect(await screen.findByText("Page 10 of 10")).toBeInTheDocument();
        await settled();
        expect(reads.at(-1)).toBe("?page=9&size=6");

        await user.click(button("Previous"));
        expect(await screen.findByText("Page 9 of 10")).toBeInTheDocument();
        await waitFor(() => expect(reads.at(-1)).toBe("?page=8&size=6"));
    });

    it("is closed to the tenant portal and to roles without the right", () => {
        const access = (email: string) => {
            const { permissions, portal } = stubAdminUser(email);
            return resolveRouteAccess("/audit", permissions, portal);
        };
        expect(access(SUPER_ADMIN)).toBe("allow");
        expect(access("access@careconnect.test")).toBe("allow");
        expect(access("auditor@careconnect.test")).toBe("deny");
        expect(access("anyone@careconnect.test")).toBe("deny");
    });
});

describe("the filters", () => {
    it("send everything together from page 1, and Reset clears it all", async () => {
        const reads = recordReads();
        const user = await open("?audit_page=3");

        await choose(user, "Event Types", "Tenant suspended");
        await choose(user, "Affected Entity", "Tenant");
        await choose(user, "Actors", "Ifeanyi Okoro");
        await choose(user, "Date Range", "Last 7 days");
        await user.type(screen.getByLabelText("Search audit log"), " apex ");

        await waitFor(() =>
            expect(reads.at(-1)).toBe(
                `?event=TENANT_SUSPENDED&entity=TENANT&search=apex&actorId=${mockAdminId(2)}&from=2026-12-24&to=2026-12-30&${PAGE}`,
            ),
        );
        await settled();
        expect(rows()).toHaveLength(1);

        await user.click(button("Reset"));
        expect(await screen.findByText("Page 1 of 10")).toBeInTheDocument();
        expect(screen.getByLabelText("Search audit log")).toHaveValue("");
    });

    it("come back from the link", async () => {
        const reads = recordReads();
        await open(
            "?audit_event=PLAN_UPDATED&audit_period=custom&audit_range=2026-12-01_2026-12-28",
        );
        expect(listReads(reads)).toEqual([
            `?event=PLAN_UPDATED&from=2026-12-01&to=2026-12-28&${PAGE}`,
        ]);
        expect(filter("Event Types")).toHaveTextContent("Plan updated");
    });

    it("start a custom range on the last 30 days, then follow the calendar", async () => {
        const reads = recordReads();
        const user = await open();
        await choose(user, "Date Range", "Custom range");
        await user.click(
            button("Custom date range, 1 Dec 2026 to 30 Dec 2026. Change"),
        );
        // The later day first: the two ends are swapped into order.
        await user.click(
            await screen.findByRole("button", {
                name: /28.*December|December 28/,
            }),
        );
        await user.click(button(/27.*December|December 27/));

        await waitFor(() =>
            expect(reads.at(-1)).toBe(`?from=2026-12-27&to=2026-12-28&${PAGE}`),
        );
        await settled();
        expect(rows()).toHaveLength(3);

        await choose(user, "Date Range", "All time");
        expect(
            screen.queryByRole("button", { name: /^Custom date range/ }),
        ).toBeNull();
    });

    it("keep the search out of the link and out of browser storage", async () => {
        const onUrlUpdate = vi.fn();
        const user = await renderPatients(<AuditLogScreen />, {
            email: SUPER_ADMIN,
            onUrlUpdate,
        });
        await user.type(screen.getByLabelText("Search audit log"), "Nneka");
        await waitFor(() =>
            expect(screen.getByText("Page 1 of 2")).toBeInTheDocument(),
        );
        for (const [{ queryString }] of onUrlUpdate.mock.calls)
            expect(queryString).not.toContain("Nneka");
        for (const storage of [localStorage, sessionStorage])
            expect(JSON.stringify({ ...storage })).not.toContain("Nneka");
    });

    it("offer to clear what matches nothing, the search included", async () => {
        const user = await open();
        await user.type(screen.getByLabelText("Search audit log"), "zzz");
        await user.click(
            await screen.findByRole("button", { name: "Clear filters" }),
        );
        expect(await screen.findByText("Page 1 of 10")).toBeInTheDocument();
    });

    it("still apply when their values cannot be read, in words", async () => {
        failWith("get", "/filters", 404);
        const reads = recordReads();
        await open("?audit_event=SOMETHING_ELSE&audit_entity=PLAN");

        expect(reads).toContain(`?event=SOMETHING_ELSE&entity=PLAN&${PAGE}`);
        expect(filter("Event Types")).toHaveTextContent("Something else");
        expect(filter("Affected Entity")).toHaveTextContent("Plan");
    });
});

describe("the actor filter", () => {
    it("lists everyone who joined, deactivated ones too, but no invited one", async () => {
        const asked = directory.recordReads();
        const user = await open();
        await user.click(filter("Actors")!);

        expect(
            (await screen.findAllByRole("option")).map(o => o.textContent),
        ).toEqual([
            "All actors",
            "Chidinma Eze",
            "Halima Bello",
            "Ifeanyi Okoro",
            "Kemi Balogun",
            "Nneka Obiora",
            "Tobi Adewale",
        ]);
        expect(asked).toEqual(["/directory?status=ALL&page=0&size=100"]);

        await user.click(screen.getByRole("option", { name: "Nneka Obiora" }));
        expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
    });

    it("tells people with the same name apart, and names one without a name", async () => {
        const { admins } = getMockStore();
        const named = (n: number) =>
            admins.find(({ admin }) => admin.id === mockAdminId(n))!.admin;
        named(1).fullName = "Chidinma Eze";
        named(3).fullName = null;
        named(4).fullName = null;
        named(4).email = null;
        const user = await open();
        await user.click(filter("Actors")!);

        for (const name of [
            "Chidinma Eze (chidinma.eze@careconnect.test)",
            "Chidinma Eze (kemi.balogun@careconnect.test)",
            "halima.bello@careconnect.test",
            "ADM-00005",
        ])
            expect(
                await screen.findByRole("option", { name }),
            ).toBeInTheDocument();
    });

    it("is hidden when the directory is refused, and the log works", async () => {
        directory.failWith("get", "/directory", 403, "PERMISSION_DENIED");
        await open();
        expect(filter("Actors")).toBeNull();
        expect(rows()).toHaveLength(6);
    });

    it("still shows an actor from the link, so it can be cleared", async () => {
        directory.failWith("get", "/directory", 403, "PERMISSION_DENIED");
        const user = await start(`?audit_actor=${NOBODY}`);
        await waitFor(() =>
            expect(filter("Actors")).toHaveTextContent("Unknown actor"),
        );
        await choose(user, "Actors", "All actors");
        expect(await screen.findByText("Page 1 of 10")).toBeInTheDocument();
        expect(filter("Actors")).toBeNull();
    });

    it("never asks for the directory without the right to read it", async () => {
        const { roles } = getMockStore();
        const role = roles.PLATFORM.find(({ name }) => name === "Access Admin");
        // The mock role decides what this admin may do.
        role!.permissions = role!.permissions.filter(
            ({ module }) => module !== "ACCESS_MANAGEMENT",
        );
        const asked = directory.recordReads();
        await renderPatients(<AuditLogScreen />, {
            email: "access@careconnect.test",
        });
        expect(await screen.findByText("Page 1 of 10")).toBeInTheDocument();
        expect(filter("Actors")).toBeNull();
        expect(asked).toEqual([]);
    });
});

describe("the record", () => {
    const sheet = (name = "AUD-90412") =>
        screen.findByRole("dialog", { name }, AFTER_RETRY);

    it("shows both times, who, what, and each field before and after", async () => {
        const user = await open(`?record=${FIRST.event.id}`);
        const drawer = within(await sheet());
        for (const text of [
            "28 Dec 2026, 15:42 UTC",
            "28 Dec 2026, 16:42",
            "Chidinma Eze",
            "Platform Config",
            "sess_88a41f92c0 · Chrome 131 / macOS 15.2",
            "max_api_latency_ms",
            "350",
            "300",
        ])
            expect(drawer.getByText(text)).toBeInTheDocument();
        expect(drawer.getAllByText("Changed")).toHaveLength(2);
        expect(drawer.queryByText("Note")).toBeNull();
        // Read only: closing is the only thing to press.
        expect(drawer.getAllByRole("button")).toHaveLength(1);

        await user.click(drawer.getByRole("button", { name: "Close" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("shows the note and an entity's id", async () => {
        await open(`?record=${MOCK_AUDIT_LOG[2].event.id}`);
        const drawer = within(await sheet("AUD-90410"));
        expect(drawer.getByText("Left the company.")).toBeInTheDocument();
        expect(
            drawer.getByText("Admin · a0000000-0000-4000-8000-000000000009"),
        ).toBeInTheDocument();
    });

    it("shows a value that holds HTML as text", async () => {
        const before = "<img src=x onerror=alert(1)>";
        answerRecord({
            ...FIRST,
            changes: [{ field: "name", before, after: "x", changed: true }],
        });
        await open(`?record=${FIRST.event.id}`);
        expect(within(await sheet()).getByText(before)).toBeInTheDocument();
    });

    it.each([
        ["an unknown id", NOBODY, 1],
        ["a broken link", "export", 0],
    ])("says so for %s", async (_case, id, asks) => {
        const reads = recordReads();
        await start(`?record=${id}`);
        const drawer = within(await sheet("Audit record"));
        expect(
            await drawer.findByText("This audit record could not be found"),
        ).toBeInTheDocument();
        expect(reads.filter(read => read === `/${id}`)).toHaveLength(asks);
    });

    it("offers Retry when it cannot be read", async () => {
        loseAnswer("get", `/${FIRST.event.id}`);
        const user = await start(`?record=${FIRST.event.id}`);
        const drawer = within(await sheet("Audit record"));
        const retry = await drawer.findByRole(
            "button",
            { name: "Retry" },
            AFTER_RETRY,
        );
        server.resetHandlers();
        await user.click(retry);
        expect(await sheet()).toBeInTheDocument();
    });
});

describe("the export", () => {
    it("downloads the server's file for the filters and search on screen", async () => {
        const reads = recordReads();
        const user = await open(
            "?audit_event=PLAN_UPDATED&audit_period=30d&audit_page=2",
        );
        await user.type(screen.getByLabelText("Search audit log"), "plan");
        await user.click(button("Export CSV"));

        await waitFor(() =>
            expect(downloadBlob).toHaveBeenCalledWith(
                "platform-audit-log-2026-12-01-to-2026-12-30.csv",
                expect.any(Blob),
            ),
        );
        expect(reads).toContain(
            "/export?event=PLAN_UPDATED&search=plan&from=2026-12-01&to=2026-12-30",
        );
    });

    it("shows progress while the server makes the file", async () => {
        let finish = () => {};
        const made = new Promise<void>(resolve => (finish = resolve));
        server.use(
            http.get("*/api/v1/admin/sys/audit-logs/export", async () => {
                await made;
                return new HttpResponse("x");
            }),
        );
        const user = await open();
        await user.click(button("Export CSV"));
        await waitFor(() =>
            expect(button(/Export CSV/)).toHaveAttribute("aria-busy", "true"),
        );
        finish();
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(button("Export CSV")).not.toHaveAttribute("aria-busy", "true");
    });

    it("says so when it fails, and can be tried again", async () => {
        failWith("get", "/export", 500);
        const user = await open();
        await user.click(button("Export CSV"));
        await waitFor(() => expect(notify.error).toHaveBeenCalled());
        expect(downloadBlob).not.toHaveBeenCalled();

        server.resetHandlers();
        await user.click(button("Export CSV"));
        await waitFor(() =>
            expect(downloadBlob).toHaveBeenCalledWith(
                "platform-audit-log.csv",
                expect.any(Blob),
            ),
        );
    });
});
