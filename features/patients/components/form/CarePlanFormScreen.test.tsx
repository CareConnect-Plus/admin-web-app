import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    choose,
    notFoundPage,
    patientNow,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { a11yProblems } from "@/features/training/components/training.test-utils";
import { notify } from "@/lib/notify";
import { mockPatientId } from "@/mocks/fixtures/patients";

import { CarePlanFormScreen } from "./CarePlanFormScreen";

// covers: spec 0031 AC-5, AC-11, AC-22, Figma 4676:102427, 4676:102550 and 4676:102725

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));
const success = vi.spyOn(notify, "success");
const open = async (n: number) => {
    const user = await renderPatients(
        <CarePlanFormScreen patientId={mockPatientId(n)} />,
    );
    await screen.findByRole("heading", { level: 1 });
    await settled();
    return user;
};
const box = (name: string) => screen.getByRole("textbox", { name });
const tick = (user: UserEvent, name: string) =>
    user.click(screen.getByRole("checkbox", { name }));

async function replace(user: UserEvent, name: string, text: string) {
    await user.clear(box(name));
    await user.type(box(name), text);
}

/** Everything but the medications, for a one hour visit on Monday. */
async function fillPlan(user: UserEvent) {
    await user.type(box("Care Needs Summary"), "Support at home");
    await tick(user, "Bathing");
    await user.click(screen.getByRole("radio", { name: "Independent" }));
    await choose(user, "Visit Frequency", "Weekly");
    await tick(user, "Monday");
    await choose(user, "Visit Duration", "1 hour");
    await user.type(box("Visit Start Time"), "9:00");
    await user.type(box("Visit End Time"), "10:00");
    await choose(user, "Assigned Carer(s)", "Grace Okonkwo");
    await user.keyboard("{Escape}");
}

async function typeDose(user: UserEvent, name: string) {
    await user.type(box("Medication Name"), name);
    await user.type(box("Dosage"), "5 mg");
    await choose(user, "Route", "Oral");
    await choose(user, "Frequency", "Once daily");
    await user.type(box("Scheduled Time"), "8:30");
}

beforeEach(() => {
    push.mockClear();
    success.mockClear();
});

describe("Create care plan", () => {
    it("saves version 1 as a draft, with the medication still being typed (AC-5)", async () => {
        const user = await open(124);
        expect(button("Save Care Plan")).toHaveAttribute(
            "aria-disabled",
            "true",
        );
        await fillPlan(user);
        await typeDose(user, "Ramipril");
        await tick(user, "Check biometrics");
        await user.click(button("Save Care Plan"));

        await waitFor(() =>
            expect(push).toHaveBeenCalledWith(
                `/patients/${mockPatientId(124)}?tab=care-plan`,
            ),
        );
        const patient = patientNow(124);
        expect(patient.detail.careStatus).toBe("CARE_PLAN_REQUIRED");
        expect(patient.plans).toHaveLength(1);
        expect(patient.plans[0]).toMatchObject({
            version: { version: 1, status: "DRAFT" },
            plan: {
                needsSummary: "Support at home",
                personalCare: ["Bathing"],
                personalCareNote:
                    "Care tasks: Medication support, Mobility support, Personal care support, Offer companionship, Meal assistance",
                mobilitySupport: "INDEPENDENT",
                routine: {
                    frequency: "Weekly",
                    days: ["MON"],
                    durationMinutes: 60,
                    startTime: "09:00",
                    endTime: "10:00",
                },
                medications: [
                    { name: "Ramipril", route: "Oral", times: ["08:30"] },
                ],
            },
            carers: [{ fullName: "Grace Okonkwo" }],
            supervisorName: "Nneka Obiora",
        });
        expect(success).toHaveBeenCalledWith(
            "Care plan saved as draft",
            "Version 1 is ready for review and approval.",
        );
    }, 15_000);

    it("suggests the tasks once a personal care need is chosen (AC-5)", async () => {
        const user = await open(124);
        expect(screen.getByText("Tasks will appear here")).toBeVisible();
        expect(
            screen.queryByRole("textbox", { name: "Additional Note" }),
        ).not.toBeInTheDocument();

        await tick(user, "Bathing");
        const mandatory = within(
            screen.getByRole("group", { name: "Mandatory" }),
        ).getAllByRole("checkbox");
        expect(mandatory).toHaveLength(4);
        mandatory.forEach(box => expect(box).toBeChecked());
        expect(box("Additional Note")).toBeVisible();

        await tick(user, "Bathing");
        expect(screen.getByText("Tasks will appear here")).toBeVisible();
    });

    it("asks for the assessment first when there is none (AC-5)", async () => {
        await open(127);
        expect(screen.getByText("The assessment comes first")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Save Care Plan" }),
        ).not.toBeInTheDocument();
    });

    it("has no accessibility problems", async () => {
        await open(124);
        expect(await a11yProblems()).toEqual([]);
    });
});

describe("Medication schedule", () => {
    const added = () =>
        within(
            screen.getByRole("list", { name: "Added medications" }),
        ).getAllByRole("listitem");

    it("adds a medication, clears the entry, and removes one (AC-5)", async () => {
        const user = await open(128);
        expect(added()).toHaveLength(2);

        await typeDose(user, "Warfarin");
        await user.click(button("Add another medication"));

        await waitFor(() => expect(added()).toHaveLength(3));
        expect(added()[2]).toHaveTextContent(
            "5 mg · 08:30 · Once daily · Oral",
        );
        const name = screen.getByLabelText("Medication Name");
        expect(name).toHaveValue("");
        expect(name).toHaveFocus();
        expect(
            screen.queryByRole("textbox", { name: "Dosage" }),
        ).not.toBeInTheDocument();

        await user.click(button("Remove Ramipril"));
        await waitFor(() => expect(added()).toHaveLength(2));
        expect(
            screen.queryByRole("button", { name: "Edit Ramipril" }),
        ).not.toBeInTheDocument();
    });

    it("changes an added medication in place (AC-5)", async () => {
        const user = await open(128);
        await user.click(button("Edit Ramipril"));
        await replace(user, "Dosage", "5 mg");
        await user.click(button("Update medication"));

        await waitFor(() =>
            expect(added()[0]).toHaveTextContent(
                "5 mg · 10:00 · Once daily · Oral",
            ),
        );
        expect(added()).toHaveLength(2);
    });

    it("cancels an edit and leaves the medication as it was (AC-5)", async () => {
        const user = await open(128);
        await user.click(button("Edit Ramipril"));
        await replace(user, "Dosage", "5 mg");
        await user.click(button("Cancel edit"));

        await waitFor(() =>
            expect(
                screen.queryByRole("textbox", { name: "Dosage" }),
            ).not.toBeInTheDocument(),
        );
        expect(added()[0]).toHaveTextContent("2.5 mg");
    });

    it("says what a half typed medication still needs (AC-5)", async () => {
        const user = await open(128);
        await user.type(box("Medication Name"), "Warfarin");
        await user.click(button("Add another medication"));

        expect(await screen.findByText("Enter the dosage")).toBeVisible();
        expect(screen.getByText("Choose the route")).toBeVisible();
        expect(added()).toHaveLength(2);
    });
});

describe("Edit care plan", () => {
    it("starts version 2 from an approved plan and keeps version 1 (AC-5)", async () => {
        const user = await open(128);
        await replace(user, "Dietary Requirements", "Low salt");
        await user.click(button("Save Care Plan"));

        await waitFor(() => expect(push).toHaveBeenCalled());
        expect(
            patientNow(128).plans.map(({ version }) => [
                version.version,
                version.status,
            ]),
        ).toEqual([
            [2, "DRAFT"],
            [1, "ACTIVE"],
        ]);
        expect(patientNow(128).plans[0].plan.dietaryRequirements).toBe(
            "Low salt",
        );
    });

    it("changes a draft in place (AC-5)", async () => {
        const user = await open(119);
        await replace(user, "Dietary Requirements", "Low salt");
        await user.click(button("Save Care Plan"));

        await waitFor(() => expect(push).toHaveBeenCalled());
        expect(
            patientNow(119).plans.map(({ version, plan }) => [
                version.version,
                plan.dietaryRequirements,
            ]),
        ).toEqual([
            [2, "Low salt"],
            [1, expect.stringContaining("Confirm dietary needs")],
        ]);
    });

    it("reloads the plan someone else changed meanwhile (AC-22)", async () => {
        const user = await open(119);
        await replace(user, "Dietary Requirements", "Low salt");
        const [draft] = patientNow(119).plans;
        draft.plan = { ...draft.plan, dietaryRequirements: "No dairy" };
        draft.version.updatedAt = "2026-12-20T09:00:00Z";
        await user.click(button("Save Care Plan"));
        await user.click(await screen.findByRole("button", { name: "Reload" }));
        await waitFor(() =>
            expect(box("Dietary Requirements")).toHaveValue("No dairy"),
        );
        expect(push).not.toHaveBeenCalled();
    });

    it("saves over someone else's draft only when told to (AC-22)", async () => {
        const user = await open(119);
        await replace(user, "Dietary Requirements", "Low salt");
        const [draft] = patientNow(119).plans;
        draft.version.updatedAt = "2026-12-20T09:00:00Z";
        await user.click(button("Save Care Plan"));
        const anyway = await screen.findByRole("button", {
            name: "Save anyway",
        });
        expect(patientNow(119).plans[0].plan.dietaryRequirements).not.toBe(
            "Low salt",
        );
        await user.click(anyway);
        await waitFor(() => expect(push).toHaveBeenCalled());
        expect(patientNow(119).plans[0].plan.dietaryRequirements).toBe(
            "Low salt",
        );
    });

    it("adds no second draft when someone else began one (AC-22)", async () => {
        const user = await open(128);
        await replace(user, "Dietary Requirements", "Low salt");
        const { plans } = patientNow(128);
        plans.unshift({
            ...plans[0],
            version: {
                ...plans[0].version,
                id: "theirs",
                version: 2,
                status: "DRAFT",
            },
        });
        await user.click(button("Save Care Plan"));
        await screen.findByRole("button", { name: "Reload" });
        expect(
            screen.queryByRole("button", { name: "Save anyway" }),
        ).not.toBeInTheDocument();
        expect(patientNow(128).plans).toHaveLength(2);
    });

    it("offers only Reload when someone approved the draft (AC-22)", async () => {
        const user = await open(119);
        await replace(user, "Dietary Requirements", "Low salt");
        patientNow(119).plans[0].version.status = "ACTIVE";
        await user.click(button("Save Care Plan"));
        await screen.findByRole("button", { name: "Reload" });
        expect(
            screen.queryByRole("button", { name: "Save anyway" }),
        ).not.toBeInTheDocument();
    });

    it("refuses visit days and an end time that do not fit (AC-5)", async () => {
        const user = await open(128);
        await tick(user, "Friday");
        await replace(user, "Visit End Time", "12:00");
        await user.click(button("Save Care Plan"));

        expect(await screen.findByText("Choose 3 days")).toBeVisible();
        expect(
            screen.getByText("A visit of 1 hour from 10:00 ends at 11:00"),
        ).toBeVisible();
        expect(push).not.toHaveBeenCalled();
    });

    it.each([
        ["09:00", "End time must be after the start time"],
        ["25:00", "Enter a 24 hour time like 09:30"],
    ])("refuses the end time %s (AC-5)", async (time, message) => {
        const user = await open(128);
        await replace(user, "Visit End Time", time);
        await user.click(button("Save Care Plan"));

        expect(await screen.findByText(message)).toBeVisible();
        expect(push).not.toHaveBeenCalled();
    });

    it("shows not found for a discharged patient (AC-11)", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        await renderPatients(
            <CarePlanFormScreen patientId={mockPatientId(126)} />,
        );
        expect(await notFoundPage()).toBeVisible();
        vi.mocked(console.error).mockRestore();
    });
});
