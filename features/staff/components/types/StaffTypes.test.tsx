import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    dialog,
    findButton,
    notFoundPage,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import {
    WRITER,
    staffCalls,
} from "@/features/staff/components/staff.test-utils";
import { MOCK_STAFF_TYPES, mockPayBandId } from "@/mocks/fixtures/finance";
import { ARCHIVED_TYPE_ID } from "@/mocks/fixtures/staff";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { StaffTypeDetailScreen } from "./StaffTypeDetailScreen";
import { StaffTypesScreen } from "./StaffTypesScreen";

// covers: spec 0012 AC-4, AC-6, AC-23 to AC-25

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

const [SENIOR, JUNIOR] = MOCK_STAFF_TYPES;
const typeNow = (id: string) =>
    getMockStore().staff.types.find(({ type }) => type.id === id)!.type;
const bandIdsOf = (id: string) =>
    getMockStore()
        .finance.payBands.filter(({ payBand }) =>
            payBand.staffTypes.some(type => type.id === id),
        )
        .map(({ payBand }) => payBand.id);

describe("the staff types list", () => {
    it("shows the cards and the archived tab", async () => {
        const user = await renderPatients(<StaffTypesScreen />);
        expect(
            await screen.findByRole("link", { name: "Senior Carer, Active" }),
        ).toHaveAttribute("href", `/staff/types/${SENIOR.id}`);
        await user.click(screen.getByRole("tab", { name: "Archived" }));
        expect(
            await screen.findByRole("link", {
                name: "Care Assistant, Archived",
            }),
        ).toBeVisible();
        await waitFor(() =>
            expect(
                screen.queryByRole("link", { name: /Senior Carer/ }),
            ).toBeNull(),
        );
    });

    it("gives someone who may only write no staff type control", async () => {
        await renderPatients(<StaffTypesScreen />, { email: WRITER });
        await screen.findByRole("link", { name: /Senior Carer/ });
        expect(
            screen.queryByRole("button", { name: "Add Staff Type" }),
        ).toBeNull();
    });
});

describe("the staff type form", () => {
    async function openAdd() {
        const user = await renderPatients(<StaffTypesScreen />);
        await user.click(await findButton("Add Staff Type"));
        const box = await dialog("Create Staff Type");
        await box.findByRole("checkbox", { name: "Senior Carer Band" });
        return { user, box };
    }

    it("adds typed competencies, and saves one still in the box", async () => {
        const { user, box } = await openAdd();
        await user.type(box.getByLabelText(/Staff Type Name/), "Night Carer");
        await user.click(box.getByText("Senior Carer Band"));
        const typed = box.getByLabelText(/Required Competencies/);
        const saves = staffCalls.recordSaves();
        await user.type(typed, "First Aid{Enter}");
        expect(saves).toEqual([]);
        await user.type(typed, "first aid{Enter}");
        await user.type(typed, "Hoist Use{Enter}");
        await user.click(box.getByRole("button", { name: "Remove Hoist Use" }));
        await user.type(typed, "Safeguarding");
        await user.click(
            box.getByRole("button", { name: "Create Staff Type" }),
        );
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        const { type } = getMockStore().staff.types.find(
            entry => entry.type.name === "Night Carer",
        )!;
        expect(type.competencies).toEqual(["First Aid", "Safeguarding"]);
        expect(bandIdsOf(type.id)).toEqual([mockPayBandId(1)]);
    });

    it("needs a pay band", async () => {
        const { user, box } = await openAdd();
        await user.type(box.getByLabelText(/Staff Type Name/), "Night Carer");
        const saves = staffCalls.recordSaves();
        await user.click(
            box.getByRole("button", { name: "Create Staff Type" }),
        );
        expect(
            await box.findByText("Link at least one pay band"),
        ).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("shows a name already in use beside the name", async () => {
        const { user, box } = await openAdd();
        await user.type(box.getByLabelText(/Staff Type Name/), "senior carer");
        await user.click(box.getByText("Senior Carer Band"));
        await user.click(
            box.getByRole("button", { name: "Create Staff Type" }),
        );
        expect(
            await box.findByText("Another staff type already has this name."),
        ).toBeVisible();
    });
});

describe("the staff type page", () => {
    it("lists the bands, the holders and the activity log", async () => {
        await renderPatients(<StaffTypeDetailScreen typeId={SENIOR.id} />);
        expect(
            await screen.findByRole("heading", { level: 1, name: SENIOR.name }),
        ).toBeVisible();
        expect(await screen.findByText(/supervisors included/)).toBeVisible();
        expect(
            screen.getByRole("table", { name: "Linked pay bands" }),
        ).toHaveTextContent("Senior Carer Band");
        expect(
            await screen.findByRole("row", { name: /Chidi Okonkwo/ }),
        ).toBeVisible();
    });

    it("keeps an archived band linked through a rename", async () => {
        const before = bandIdsOf(JUNIOR.id);
        expect(before).not.toEqual([]);
        const user = await renderPatients(
            <StaffTypeDetailScreen typeId={JUNIOR.id} />,
        );
        await user.click(await findButton("Edit"));
        const box = await dialog("Edit Staff Type");
        const name = box.getByLabelText(/Staff Type Name/);
        await user.clear(name);
        await user.type(name, "Trainee Carer");
        await user.click(box.getByRole("button", { name: "Save Changes" }));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(typeNow(JUNIOR.id).name).toBe("Trainee Carer");
        expect(bandIdsOf(JUNIOR.id)).toEqual(before);
    });

    it("asks before saving over someone else's change", async () => {
        const user = await renderPatients(
            <StaffTypeDetailScreen typeId={SENIOR.id} />,
        );
        await user.click(await findButton("Edit"));
        const box = await dialog("Edit Staff Type");
        typeNow(SENIOR.id).description = "Changed elsewhere";
        await user.type(box.getByLabelText(/Staff Type Name/), " 2");
        const saves = staffCalls.recordSaves();
        await user.click(box.getByRole("button", { name: "Save Changes" }));
        expect(await screen.findByRole("alertdialog")).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("archives after saying who keeps it, then is read only", async () => {
        const user = await renderPatients(
            <StaffTypeDetailScreen typeId={SENIOR.id} />,
        );
        await user.click(await findButton("Archive"));
        const box = await dialog("Archive Senior Carer?");
        expect(
            await box.findByText(/\d+ people have this type and keep it/),
        ).toBeVisible();
        expect(box.getByText(/cannot be undone here/)).toBeVisible();
        await user.click(
            box.getByRole("button", { name: "Archive Staff Type" }),
        );
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        await waitFor(() =>
            expect(screen.queryByRole("button", { name: "Edit" })).toBeNull(),
        );
        expect(typeNow(SENIOR.id).status).toBe("ARCHIVED");
    });

    it("gives no number when the count cannot be read", async () => {
        const user = await renderPatients(
            <StaffTypeDetailScreen typeId={SENIOR.id} />,
        );
        await settled();
        staffCalls.failWith("get", "", 500);
        await user.click(button("Archive"));
        const box = await dialog("Archive Senior Carer?");
        expect(
            await box.findByText(/Staff who have this type keep it/),
        ).toBeVisible();
    });

    it("shows an archived type with no controls", async () => {
        await renderPatients(
            <StaffTypeDetailScreen typeId={ARCHIVED_TYPE_ID} />,
        );
        expect(
            await screen.findByRole("heading", {
                level: 1,
                name: "Care Assistant",
            }),
        ).toBeVisible();
        for (const name of ["Edit", "Archive"])
            expect(screen.queryByRole("button", { name })).toBeNull();
    });

    it("keeps every band and competency when only the name changes", async () => {
        const before = [...typeNow(SENIOR.id).competencies];
        const user = await renderPatients(
            <StaffTypeDetailScreen typeId={SENIOR.id} />,
        );
        await user.click(await findButton("Edit"));
        const box = await dialog("Edit Staff Type");
        await user.type(box.getByLabelText(/Staff Type Name/), " II");
        await user.click(box.getByRole("button", { name: "Save Changes" }));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(typeNow(SENIOR.id).competencies).toEqual(before);
    });

    it("sends no second archive when someone else archived it (AC-5)", async () => {
        const user = await renderPatients(
            <StaffTypeDetailScreen typeId={SENIOR.id} />,
        );
        await user.click(await findButton("Archive"));
        const box = await dialog("Archive Senior Carer?");
        typeNow(SENIOR.id).status = "ARCHIVED";
        const saves = staffCalls.recordSaves();
        await user.click(
            box.getByRole("button", { name: "Archive Staff Type" }),
        );
        await waitFor(() => expect(notify.warning).toHaveBeenCalled());
        expect(saves).toEqual([]);
        expect(notify.success).not.toHaveBeenCalled();
        await waitFor(() =>
            expect(screen.queryByRole("button", { name: "Edit" })).toBeNull(),
        );
    });

    it("shows the not found page for an unknown type (AC-3)", async () => {
        await renderPatients(<StaffTypeDetailScreen typeId="nothing" />);
        expect(await notFoundPage()).toBeVisible();
    });

    it("gives someone who may only write no Edit or Archive (AC-4)", async () => {
        await renderPatients(<StaffTypeDetailScreen typeId={SENIOR.id} />, {
            email: WRITER,
        });
        await screen.findByRole("heading", { level: 1, name: SENIOR.name });
        for (const name of ["Edit", "Archive"])
            expect(screen.queryByRole("button", { name })).toBeNull();
    });
});
