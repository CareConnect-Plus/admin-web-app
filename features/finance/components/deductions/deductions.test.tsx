import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    failWith,
    finance,
    isBlocked,
    recordBodies,
    recordSaves,
} from "@/features/finance/components/finance.test-utils";
import type { DeductionInput } from "@/features/finance/types";
import {
    READ_ONLY,
    button,
    choose,
    dialog,
    findButton,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import { MOCK_STAFF_TYPES, mockDeductionId } from "@/mocks/fixtures/finance";
import { server } from "@/mocks/node";

import { DeductionDetailScreen } from "./DeductionDetailScreen";
import { AddDeductionScreen } from "./DeductionFormScreen";
import { DeductionsScreen } from "./DeductionsScreen";
import { EditDeductionScreen } from "./EditDeductionScreen";

// covers: spec 0010 AC-4, AC-25, AC-26

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));

const NOTICE = "These deductions are kept for your records";
const ACTIVE = mockDeductionId(1);
const activeNow = () =>
    finance().deductions.find(({ deduction }) => deduction.id === ACTIVE)!
        .deduction;

async function fillIn(percent: string) {
    const user = await renderPatients(<AddDeductionScreen />);
    await screen.findByText("Select staff type");
    await choose(user, "Staff Type*", MOCK_STAFF_TYPES[3].name);
    await user.type(screen.getAllByPlaceholderText(/name/i)[0], "Union dues");
    await user.type(screen.getAllByRole("textbox")[1], percent);
    return user;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("deductions", () => {
    it("says on every page that carer pay does not change", async () => {
        await renderPatients(<DeductionsScreen />);
        expect(await screen.findByText(NOTICE)).toBeVisible();
        expect(
            (await screen.findAllByRole("link", { name: /Carer/ }))[0],
        ).toBeVisible();
    });

    it("saves a new set, with today as its first day", async () => {
        const user = await fillIn("12.5%");
        expect(screen.getByText(NOTICE)).toBeVisible();
        const bodies = recordBodies<DeductionInput>("/finance/deductions");
        await user.click(button("Add Deduction"));
        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/finance/deductions"),
        );
        const saved = bodies.filter(body => "staffTypeId" in body);
        expect(saved).toEqual([
            {
                staffTypeId: MOCK_STAFF_TYPES[3].id,
                effectiveDate: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
                entries: [{ name: "Union dues", percent: 12.5 }],
            },
        ]);
    });

    it("never sends more than 100%", async () => {
        const user = await fillIn("101");
        const saves = recordSaves();
        await user.click(button("Add Deduction"));
        expect(
            await screen.findByText(
                "Total rates are 101%. Reduce deductions to 100% or less.",
            ),
        ).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("blocks a second save after a lost answer until the tick", async () => {
        const user = await fillIn("5");
        failWith("post", "/deductions", 500);
        await user.click(button("Add Deduction"));
        const tick = await screen.findByRole("checkbox", {
            name: "I checked the list and want to save this one",
        });
        isBlocked(button("Add Deduction"));
        await user.click(tick);
        expect(button("Add Deduction")).not.toHaveAttribute(
            "aria-disabled",
            "true",
        );
    });

    it("shows the API's preview, and its failure only there", async () => {
        failWith("post", "/deductions/preview", 500);
        await renderPatients(<DeductionDetailScreen id={ACTIVE} />);
        expect(
            await screen.findByText(
                "We could not load the preview. You can still save.",
            ),
        ).toBeVisible();
        expect(notify.error).not.toHaveBeenCalled();
    });

    it("asks before it replaces a colleague's change (AC-26)", async () => {
        const user = await renderPatients(<EditDeductionScreen id={ACTIVE} />);
        await findButton("Save Changes");
        activeNow().entries[0].percent = 3;
        const saves = recordSaves();
        await user.click(button("Save Changes"));
        await screen.findByRole("alertdialog");
        expect(saves.filter(line => line.startsWith("PUT"))).toEqual([]);
        await user.click(button("Reload"));
        expect(await screen.findByDisplayValue("3%")).toBeVisible();
    });

    it("archives after asking, and then offers nothing more", async () => {
        const user = await renderPatients(
            <DeductionDetailScreen id={ACTIVE} />,
        );
        await user.click(await findButton("Archive"));
        const box = await dialog(
            `Archive ${MOCK_STAFF_TYPES[0].name} deductions?`,
        );
        await user.click(
            box.getByRole("button", { name: "Archive Deductions" }),
        );
        await waitFor(() => expect(activeNow().status).toBe("ARCHIVED"));
        await waitFor(() =>
            expect(screen.queryByRole("link", { name: "Edit" })).toBeNull(),
        );
    });

    it("shows a reader no control and asks for no preview (AC-4)", async () => {
        const saves = recordSaves();
        await renderPatients(<DeductionDetailScreen id={ACTIVE} />, {
            email: READ_ONLY,
        });
        await screen.findByText("Deduction overview");
        expect(screen.queryByText("Revenue-split preview")).toBeNull();
        expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
        expect(saves).toEqual([]);
    });
});
