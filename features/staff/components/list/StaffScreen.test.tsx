import { act, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    READ_ONLY,
    choose,
    dialog,
    findButton,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import {
    personNamed,
    recordListCalls,
    staffCalls,
} from "@/features/staff/components/staff.test-utils";
import { MOCK_STAFF_TYPES } from "@/mocks/fixtures/finance";
import { server } from "@/mocks/node";

import { StaffScreen } from "./StaffScreen";

// covers: spec 0012 AC-2, AC-3, AC-4, AC-6, AC-7, AC-8, AC-9, AC-10

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

const rowOf = async (name: RegExp) => screen.findByRole("row", { name });

describe("the staff list", () => {
    it("sends the tab, the filters and the page to the API", async () => {
        const calls = recordListCalls();
        const [type] = MOCK_STAFF_TYPES;
        await renderPatients(<StaffScreen />, {
            search: `?staff_tab=carer&staff_status=SUSPENDED&staff_type=${type.id}`,
        });
        expect(await rowOf(/Uche Bello/)).toBeVisible();
        expect(screen.queryByRole("row", { name: /Chidi/ })).toBeNull();
        const list = calls[0].replace("GET ", "");
        expect(Object.fromEntries(new URLSearchParams(list))).toMatchObject({
            role: "CARER",
            status: "SUSPENDED",
            staffTypeId: type.id,
            page: "0",
            size: "10",
        });
    });

    it("searches through the API and keeps the text out of the URL", async () => {
        const onUrlUpdate = vi.fn();
        const user = await renderPatients(<StaffScreen />, { onUrlUpdate });
        await user.type(await screen.findByRole("searchbox"), "Nnaji");
        await waitFor(() =>
            expect(screen.queryByRole("row", { name: /Chidi/ })).toBeNull(),
        );
        expect(await rowOf(/Ada Nnaji/)).toBeVisible();
        for (const [{ queryString }] of onUrlUpdate.mock.calls)
            expect(queryString).not.toMatch(/nnaji/i);
    });

    it("says so when nothing matches", async () => {
        await renderPatients(<StaffScreen />, {
            search: "?staff_tab=supervisor&staff_status=SUSPENDED",
        });
        expect(await findButton(/Clear/)).toBeVisible();
    });

    it("takes the data away when the API refuses access", async () => {
        staffCalls.failWith("get", "", 403, "FORBIDDEN");
        await renderPatients(<StaffScreen />);
        await settled();
        expect(screen.queryByRole("table")).toBeNull();
        expect(screen.queryByText(/Chidi/)).toBeNull();
    });

    it("hides Add Staff from a reader", async () => {
        await renderPatients(<StaffScreen />, { email: READ_ONLY });
        expect(await rowOf(/Chidi/)).toBeVisible();
        expect(screen.queryByRole("button", { name: "Add Staff" })).toBeNull();
    });
});

describe("Add Staff", () => {
    async function openAdd() {
        const user = await renderPatients(<StaffScreen />);
        await user.click(await findButton("Add Staff"));
        const box = await dialog("Add Staff");
        return { user, box };
    }
    async function fill(
        user: UserEvent,
        box: Awaited<ReturnType<typeof dialog>>,
        { email = "bisi@example.com", type = "Senior Carer" } = {},
    ) {
        await user.type(box.getByLabelText(/Full Name/), "Bisi Alade");
        await user.type(box.getByLabelText(/Email Address/), email);
        const pick = async (label: RegExp, option: string) => {
            await user.click(box.getByLabelText(label));
            await user.click(
                await screen.findByRole("option", { name: option }),
            );
        };
        await pick(/^Role/, "Carer");
        await pick(/Staff Type/, type);
        await pickStartDate(user, box);
    }
    async function pickStartDate(
        user: UserEvent,
        box: Awaited<ReturnType<typeof dialog>>,
    ) {
        await user.click(box.getByLabelText(/Employment Start Date/));
        const grid = await screen.findByRole("grid");
        await user.click(within(grid).getAllByText("15")[0]);
    }

    it("adds a carer with the only pay band and no supervisor", async () => {
        const { user, box } = await openAdd();
        await fill(user, box);
        expect(box.getByLabelText(/Pay Band/)).toHaveTextContent(
            "Senior Carer Band",
        );
        expect(
            box.getByText("You can assign a supervisor later."),
        ).toBeVisible();
        await user.click(box.getByRole("button", { name: "Add Staff" }));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        const { detail } = personNamed("Bisi Alade")!;
        expect(detail.staff.status).toBe("INVITED");
        expect(detail.supervisorId).toBeNull();
        expect(await rowOf(/Bisi Alade/)).toHaveTextContent("Invited");
    });

    it("says when a staff type has no band that can be used", async () => {
        const { user, box } = await openAdd();
        await fill(user, box, { type: "Junior Carer" });
        expect(
            await box.findByText(/has no pay band that can be used/),
        ).toBeVisible();
        const calls = recordListCalls();
        await user.click(box.getByRole("button", { name: "Add Staff" }));
        expect(await box.findByText("Choose a pay band")).toBeVisible();
        expect(calls).toEqual([]);
    });

    it("keeps the chosen band when a background refresh fails (AC-3)", async () => {
        const { user, box } = await openAdd();
        await fill(user, box);
        const band = box.getByLabelText(/Pay Band/);
        expect(band).toHaveTextContent("Senior Carer Band");
        let failed = 0;
        server.use(
            http.get("*/api/v1/admin/tenant/staff/types/:id", () => {
                failed += 1;
                return HttpResponse.json({ error: "OOPS" }, { status: 500 });
            }),
            http.get("*/api/v1/admin/tenant/options/*", () =>
                HttpResponse.json({ error: "OOPS" }, { status: 500 }),
            ),
        );
        await act(async () => {
            window.dispatchEvent(new Event("visibilitychange"));
        });
        await waitFor(() => expect(failed).toBeGreaterThan(0));
        await act(() => new Promise(resolve => setTimeout(resolve, 100)));
        expect(band).toHaveTextContent("Senior Carer Band");
        expect(box.queryByText(/We could not load/)).toBeNull();
        await user.click(box.getByRole("button", { name: "Add Staff" }));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(personNamed("Bisi Alade")).toBeDefined();
    });

    it("says so when the bands cannot be loaded at all", async () => {
        staffCalls.failWith("get", "/types/:id", 500);
        const { user, box } = await openAdd();
        await fill(user, box);
        expect(
            await box.findByText(/We could not load the pay bands/),
        ).toBeVisible();
        const calls = recordListCalls();
        await user.click(box.getByRole("button", { name: "Add Staff" }));
        expect(await box.findByText("Choose a pay band")).toBeVisible();
        expect(calls).toEqual([]);
    });

    it("offers Carer and Supervisor only", async () => {
        const { user, box } = await openAdd();
        await user.click(box.getByLabelText(/^Role/));
        expect(
            (await screen.findAllByRole("option")).map(o => o.textContent),
        ).toEqual(["Carer", "Supervisor"]);
    });

    it("shows an email already in use beside the field", async () => {
        const { user, box } = await openAdd();
        await fill(user, box, { email: "chidi.okonkwo.3@example.com" });
        await user.click(box.getByRole("button", { name: "Add Staff" }));
        expect(
            await box.findByText("Someone already uses this email address."),
        ).toBeVisible();
        expect(box.getByLabelText(/Full Name/)).toHaveValue("Bisi Alade");
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("warns when no invitation email went out, and never shows the link", async () => {
        const { user, box } = await openAdd();
        await fill(user, box);
        server.use(
            http.post("*/api/v1/admin/tenant/staff", () =>
                HttpResponse.json({
                    staff: { staff: { id: "abc", status: "INVITED" } },
                    emailSent: false,
                    inviteExpiresAt: null,
                    devInviteLink: "https://secret.example.com",
                }),
            ),
        );
        await user.click(box.getByRole("button", { name: "Add Staff" }));
        expect(
            await screen.findByText(/no invitation email went out/),
        ).toBeVisible();
        expect(
            screen.getByRole("link", { name: "Open their profile" }),
        ).toHaveAttribute("href", "/staff/abc");
        expect(document.body.innerHTML).not.toContain("secret.example.com");
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("offers no archived staff type (AC-25)", async () => {
        const { user, box } = await openAdd();
        await user.click(box.getByLabelText(/Staff Type/));
        const names = (await screen.findAllByRole("option")).map(
            ({ textContent }) => textContent,
        );
        expect(names).toContain("Senior Carer");
        expect(names).not.toContain("Care Assistant");
    });

    it("asks for every required field before it sends (AC-8)", async () => {
        const { user, box } = await openAdd();
        const calls = recordListCalls();
        await user.click(box.getByRole("button", { name: "Add Staff" }));
        for (const message of [
            "Enter the staff member’s full name",
            "Enter an email address",
            "Choose a role",
            "Choose a staff type",
            "Choose a pay band",
            "Choose the employment start date",
        ])
            expect(await box.findByText(message)).toBeVisible();
        expect(box.getByLabelText(/Full Name/)).toBeInvalid();
        expect(calls).toEqual([]);
    });

    it("has no supervisor field for a supervisor (AC-8)", async () => {
        const { user, box } = await openAdd();
        await user.click(box.getByLabelText(/^Role/));
        await user.click(
            await screen.findByRole("option", { name: "Supervisor" }),
        );
        expect(box.queryByLabelText(/^Supervisor/)).toBeNull();
    });

    it("sends once when the answer is lost, and keeps the form", async () => {
        const { user, box } = await openAdd();
        await fill(user, box);
        staffCalls.loseAnswer("post", "");
        const calls = recordListCalls();
        await user.click(box.getByRole("button", { name: "Add Staff" }));
        expect(await box.findByText(/This person/)).toBeVisible();
        expect(box.getByLabelText(/Full Name/)).toHaveValue("Bisi Alade");
        expect(calls.filter(call => call.startsWith("POST"))).toHaveLength(1);
    });
});

it("filters by status from the popover", async () => {
    const user = await renderPatients(<StaffScreen />);
    await rowOf(/Chidi/);
    await user.click(await findButton(/Filter/));
    await choose(user, "Status", "Invited");
    await user.click(await findButton(/Apply/));
    await waitFor(() =>
        expect(screen.queryByRole("row", { name: /Chidi/ })).toBeNull(),
    );
    expect(await rowOf(/Ada Nnaji/)).toBeVisible();
});
