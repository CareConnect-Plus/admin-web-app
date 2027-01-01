import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    choose,
    dialog,
    notFoundPage,
    patientNow,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { a11yProblems } from "@/features/training/components/training.test-utils";
import { apiUrl } from "@/lib/api/url";
import { notify } from "@/lib/notify";
import { mockPatientId } from "@/mocks/fixtures/patients";
import { server } from "@/mocks/node";
import { apiError } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

import { EditPatientScreen, PatientFormScreen } from "./PatientFormScreen";

// covers: spec 0031 AC-3, AC-14, AC-15, AC-22, AC-23, Figma 4676:99510, 4676:99639 and 4676:99817

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));
const success = vi.spyOn(notify, "success");
const warning = vi.spyOn(notify, "warning");
const failure = vi.spyOn(notify, "error");
const openEdit = async (n: number) => {
    const user = await renderPatients(
        <EditPatientScreen patientId={mockPatientId(n)} />,
    );
    await screen.findByRole("heading", { name: "Edit Patient" });
    await settled();
    return user;
};
const box = (name: string) => screen.getByRole("textbox", { name });
const phones = () => screen.getAllByRole("textbox", { name: "Phone Number" });

async function replace(user: UserEvent, field: HTMLElement, text: string) {
    await user.clear(field);
    await user.type(field, text);
}

const yesNo = (question: string, answer: "Yes" | "No") =>
    within(screen.getByRole("radiogroup", { name: question })).getByRole(
        "radio",
        { name: answer },
    );
const closed = () =>
    waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

/** Asthma, no walking without a wheelchair, one allergy, one medication. */
async function fillHealth(user: UserEvent) {
    await user.click(button("Conditions"));
    const conditions = await dialog("Medical Conditions");
    await user.click(conditions.getByRole("checkbox", { name: "Asthma" }));
    await user.click(button("Save Conditions"));
    await closed();

    await user.click(yesNo("Is patient able to walk?", "No"));
    await user.click(button("Mobility aid required"));
    const aids = await dialog("Mobility Information");
    await user.click(aids.getByRole("checkbox", { name: "Wheelchair" }));
    await user.click(button("Save Mobility"));
    await closed();

    await user.click(yesNo("Any known allergies?", "Yes"));
    await user.click(button("Add allergy"));
    const allergy = await dialog("Allergy Information");
    await user.type(allergy.getByLabelText("Allergy Name"), "Latex");
    await user.type(allergy.getByLabelText("Reaction"), "Hives");
    await choose(user, "Severity", "Moderate");
    await user.click(button("Save Allergy"));
    await closed();

    await user.click(button("Add Medication"));
    const dose = await dialog("Medication List");
    await user.type(dose.getByLabelText("Medication Name"), "Metformin");
    await user.type(dose.getByLabelText("Dosage"), "500mg");
    await choose(user, "Frequency", "Once daily");
    await user.type(dose.getByLabelText("Scheduled Time"), "8:00");
    await user.click(button("Save Medication"));
    await closed();
}

async function fillNew(user: UserEvent) {
    await user.type(box("First Name"), " Ada ");
    await user.type(box("Last Name"), "Obi");
    await user.click(screen.getByLabelText("Date of Birth"));
    await user.click(
        await screen.findByRole("button", { name: /\b1 December 2026/ }),
    );
    await user.click(screen.getByRole("radio", { name: "Female" }));
    await user.type(box("Email Address"), "ada@example.com");
    await user.type(box("Home Address"), "1 Road");
    await user.type(box("NIN"), "123 4567 8901");
    await user.type(box("Contact Name"), "Obi J");
    await choose(user, "Relationship", "Brother");
    const [contactPhone, phone] = phones();
    await user.type(contactPhone, "8012345679");
    await user.type(phone, "0801 234 5678");
    await choose(user, "Assigned Supervisor", "Kemi Olusanya");
    await user.type(box("Initial Assessment Notes"), "Hip surgery");
}

beforeEach(() => {
    vi.useFakeTimers({
        toFake: ["Date"],
        now: new Date("2026-12-15T09:00:00Z"),
    });
    push.mockClear();
    success.mockClear();
    warning.mockClear();
    failure.mockClear();
    return () => vi.useRealTimers();
});

describe("Add New Patient", () => {
    it("waits for every field, registers the patient, then saves their health answers (AC-3)", async () => {
        const user = await renderPatients(<PatientFormScreen />);
        expect(button("Add Patient")).toHaveAttribute("aria-disabled", "true");
        await fillNew(user);
        expect(button("Add Patient")).toHaveAttribute("aria-disabled", "true");
        await fillHealth(user);
        await user.click(button("Add Patient"));

        await waitFor(() => expect(push).toHaveBeenCalledWith("/patients"));
        const { patients } = getMockStore();
        expect(patients).toHaveLength(9);
        expect(patients[0]).toMatchObject({
            detail: {
                patientCode: "PC-000129",
                fullName: "Ada Obi",
                dateOfBirth: "2026-12-01",
                gender: "FEMALE",
                phone: "+2348012345678",
                ninMasked: "*******8901",
                emergencyContactRelationship: "Brother",
                emergencyContactPhone: "+2348012345679",
                supervisorName: "Kemi Olusanya",
                careStatus: "AWAITING_ASSESSMENT",
                intakeNotes:
                    "Hip surgery\n\nAble to walk: No\nMobility aids: Wheelchair",
            },
            health: {
                conditions: [{ name: "Asthma" }],
                allergies: [
                    { name: "Latex", reaction: "Hives", severity: "MODERATE" },
                ],
                medications: [
                    { name: "Metformin", dosage: "500mg", doseTimes: "08:00" },
                ],
            },
        });
        expect(success).toHaveBeenCalledWith(
            "Patient added successfully",
            "Ada Obi has been registered. Kemi Olusanya has been asked to complete the assessment.",
        );
        expect(warning).not.toHaveBeenCalled();
    }, 30_000);

    it("keeps what did not save, and never adds an answer twice (AC-23)", async () => {
        const url = apiUrl(
            "/api/v1/admin/tenant/patients/:id/health-profile/allergies",
        );
        server.use(http.post(url, () => apiError(500, "INTERNAL", "Later.")));
        const user = await renderPatients(<PatientFormScreen />);
        await fillNew(user);
        await fillHealth(user);
        await user.click(button("Add Patient"));

        expect(
            await screen.findByRole("heading", {
                name: "Some health details were not saved",
            }),
        ).toHaveFocus();
        expect(screen.getByText("Latex allergy")).toBeVisible();
        expect(screen.queryByText(/Metformin/)).not.toBeInTheDocument();
        expect(await a11yProblems()).toEqual([]);

        await user.click(button("Leave"));
        const leave = await dialog("Leave without saving these?");
        await user.click(leave.getByRole("button", { name: "Cancel" }));
        expect(push).not.toHaveBeenCalled();

        await user.click(button("Try again"));
        expect(
            await screen.findByText(
                "Some details still did not save. Try again.",
            ),
        ).toBeVisible();

        // The server kept it although the call failed.
        const [{ health }] = getMockStore().patients;
        health.allergies.push({
            id: "late",
            name: "Latex",
            reaction: "Hives",
            severity: "MODERATE",
            notes: null,
            authoredBy: "CLINICIAN",
            updatedAt: null,
        });
        await user.click(button("Try again"));
        await waitFor(() => expect(push).toHaveBeenCalledWith("/patients"));
        expect(getMockStore().patients).toHaveLength(9);
        expect(health.allergies).toHaveLength(1);
        expect(health.medications).toHaveLength(1);
    }, 30_000);

    it("puts an email already in use beside the field (AC-3)", async () => {
        const user = await renderPatients(<PatientFormScreen />);
        await fillNew(user);
        await fillHealth(user);
        await replace(user, box("Email Address"), "uche.okonkwo@example.com");
        await user.click(button("Add Patient"));
        expect(
            await screen.findByText("Someone already uses this email address."),
        ).toBeVisible();
        expect(box("Email Address")).toBeInvalid();
        expect(push).not.toHaveBeenCalled();
    }, 30_000);

    it("lets no known conditions stand only on its own (AC-15)", async () => {
        const user = await renderPatients(<PatientFormScreen />);
        await user.click(button("Conditions"));
        const form = await dialog("Medical Conditions");
        const tick = (name: string) => form.getByRole("checkbox", { name });
        await user.click(tick("Asthma"));
        await user.click(tick("No known medical conditions"));
        expect(tick("Asthma")).not.toBeChecked();
        await user.click(tick("Diabetes"));
        expect(tick("No known medical conditions")).not.toBeChecked();
        expect(tick("Diabetes")).toBeChecked();
    });

    it("has no accessibility problems", async () => {
        await renderPatients(<PatientFormScreen />);
        expect(await a11yProblems()).toEqual([]);
    });
});

describe("Edit Patient", () => {
    it("keeps Save Changes blocked until something changes, then saves (AC-3)", async () => {
        const user = await openEdit(119);
        expect(box("First Name")).toHaveValue("Uche");
        expect(box("Last Name")).toHaveValue("Okonkwo");
        expect(button("Save Changes")).toHaveAttribute("aria-disabled", "true");

        await replace(user, box("Home Address"), "2 New Road");
        await user.click(button("Save Changes"));

        await waitFor(() =>
            expect(push).toHaveBeenCalledWith(
                `/patients/${mockPatientId(119)}`,
            ),
        );
        expect(patientNow(119).detail).toMatchObject({
            fullName: "Uche Okonkwo",
            address: "2 New Road",
            phone: "+2347012345678",
            ninMasked: "*******7438",
            careStatus: "CARE_ACTIVE",
            supervisorName: "Kemi Olusanya",
        });
        expect(success).toHaveBeenCalledWith(
            "Patient record updated",
            "Uche Okonkwo is up to date.",
        );
    });

    describe("when someone else saved meanwhile (AC-22)", () => {
        const change = async () => {
            const user = await openEdit(119);
            await replace(user, box("Home Address"), "2 New Road");
            return user;
        };
        const clash = () =>
            screen.findByRole("alertdialog", {
                name: "Someone else changed this record",
            });

        it("keeps the form when closed, then saves anyway", async () => {
            const user = await change();
            patientNow(119).detail.phone = "+2348099999999";
            await user.click(button("Save Changes"));
            await clash();
            await user.keyboard("{Escape}");
            await waitFor(() =>
                expect(screen.queryByRole("alertdialog")).toBeNull(),
            );
            expect(box("Home Address")).toHaveValue("2 New Road");
            expect(patientNow(119).detail.address).not.toBe("2 New Road");

            await user.click(button("Save Changes"));
            await clash();
            await user.click(button("Save anyway"));
            await waitFor(() =>
                expect(patientNow(119).detail.address).toBe("2 New Road"),
            );
        });

        it("reloads the form with their change", async () => {
            const user = await change();
            patientNow(119).detail.address = "9 Their Road";
            await user.click(button("Save Changes"));
            await clash();
            await user.click(button("Reload"));
            await waitFor(() =>
                expect(box("Home Address")).toHaveValue("9 Their Road"),
            );
        });

        it("saves nothing when it cannot check", async () => {
            const user = await change();
            server.use(
                http.get(apiUrl("/api/v1/admin/tenant/patients/:id"), () =>
                    apiError(403, "FORBIDDEN", "No."),
                ),
            );
            await user.click(button("Save Changes"));
            await waitFor(() =>
                expect(failure).toHaveBeenCalledWith(
                    "Nothing was saved",
                    expect.any(String),
                ),
            );
            expect(box("Home Address")).toHaveValue("2 New Road");
            expect(patientNow(119).detail.address).not.toBe("2 New Road");
            expect(push).not.toHaveBeenCalled();
        });

        it("offers only Reload for a discharged patient", async () => {
            const user = await change();
            patientNow(119).detail.careStatus = "INACTIVE_CARE";
            await user.click(button("Save Changes"));
            await clash();
            expect(
                screen.queryByRole("button", { name: "Save anyway" }),
            ).not.toBeInTheDocument();
            await user.click(button("Reload"));
            expect(push).toHaveBeenCalledWith(
                `/patients/${mockPatientId(119)}`,
            );
        });
    });

    it("locks the email and leaves health to the health profile tab (AC-15)", async () => {
        await openEdit(119);
        expect(box("Email Address")).toBeDisabled();
        expect(
            screen.queryByRole("heading", { name: "Health Profile" }),
        ).not.toBeInTheDocument();
        expect(screen.getByText(/The saved NIN ends in 7438/)).toBeVisible();
    });

    it("does not ask for what the record never had (AC-3)", async () => {
        Object.assign(patientNow(119).detail, {
            address: null,
            emergencyContactPhone: null,
        });
        const user = await openEdit(119);
        await replace(user, box("First Name"), "Uchenna");
        await user.click(button("Save Changes"));
        await waitFor(() => expect(push).toHaveBeenCalled());
        expect(patientNow(119).detail.fullName).toBe("Uchenna Okonkwo");
    });

    it("has no accessibility problems", async () => {
        await openEdit(119);
        expect(await a11yProblems()).toEqual([]);
    });

    it("refuses a wrong NIN and phone number, and says why (AC-3)", async () => {
        const user = await openEdit(119);
        await replace(user, box("NIN (Optional)"), "123");
        await replace(user, phones()[1], "801");
        await user.click(button("Save Changes"));

        expect(
            await screen.findByText("NIN must contain exactly 11 digits."),
        ).toBeVisible();
        expect(screen.getByText("Enter 10 digits")).toBeVisible();
        expect(box("NIN (Optional)")).toBeInvalid();
        expect(push).not.toHaveBeenCalled();
    });

    it.each([mockPatientId(126), "nobody"])(
        "shows not found for a discharged or unknown patient: %s (AC-14)",
        async patientId => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            await renderPatients(<EditPatientScreen patientId={patientId} />);
            expect(await notFoundPage()).toBeVisible();
            vi.mocked(console.error).mockRestore();
        },
    );
});
