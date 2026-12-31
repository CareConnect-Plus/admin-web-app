import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    choose,
    dialog,
    patientNow,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import {
    PATIENTS_STUB,
    readPatientsStub,
    setPatientsStub,
} from "@/features/patients/stubs/patients";
import { a11yProblems } from "@/features/training/components/training.test-utils";
import { notify } from "@/lib/notify";

import { EditPatientScreen, PatientFormScreen } from "./PatientFormScreen";

// covers: spec 0031 AC-3, Figma 4676:99510, 4676:99639 and 4676:99817

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));
vi.mock("@/features/clinical/components/ClinicalBits", async original => ({
    ...(await original<object>()),
    wait: () => Promise.resolve(),
}));

const success = vi.spyOn(notify, "success");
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
const bill = (name = "bill.pdf", type = "application/pdf") =>
    new File(["x"], name, { type });
const uploader = () => screen.getByLabelText(/^Proof of Address:/);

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
    await user.click(button("Save Allergy"));
    await closed();

    await user.click(button("Add Medication"));
    const dose = await dialog("Medication List");
    await user.type(dose.getByLabelText("Medication Name"), "Metformin");
    await user.type(dose.getByLabelText("Dosage"), "500mg");
    await user.type(dose.getByLabelText("Frequency"), "Once daily");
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
    await user.upload(uploader(), bill());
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
    setPatientsStub(PATIENTS_STUB);
    push.mockClear();
    success.mockClear();
    return () => vi.useRealTimers();
});

describe("Add New Patient", () => {
    it("waits for every field, then registers the patient first in the list (AC-3)", async () => {
        const user = renderPatients(<PatientFormScreen />);
        expect(button("Add Patient")).toHaveAttribute("aria-disabled", "true");

        await fillNew(user);
        expect(button("Add Patient")).toHaveAttribute("aria-disabled", "true");
        await fillHealth(user);
        expect(await screen.findByText("Complete")).toBeVisible();
        expect(push).not.toHaveBeenCalled();
        await user.click(button("Add Patient"));

        await waitFor(() => expect(push).toHaveBeenCalledWith("/patients"));
        expect(readPatientsStub()).toHaveLength(PATIENTS_STUB.length + 1);
        expect(readPatientsStub()[0]).toMatchObject({
            code: "PC-000129",
            firstName: "Ada",
            birthDate: "2026-12-01",
            gender: "FEMALE",
            phone: "+2348012345678",
            nin: "12345678901",
            contact: { relationship: "Brother", phone: "+2348012345679" },
            supervisor: { name: "Kemi Olusanya" },
            status: "AWAITING_ASSESSMENT",
            assessment: null,
            careRequest: null,
            proofOfAddress: { name: "bill.pdf", sizeBytes: 1 },
            canWalk: false,
            mobilityAids: ["Wheelchair"],
            health: {
                diagnoses: [{ name: "Asthma", author: "CLINICIAN" }],
                allergies: [
                    { name: "Latex", reaction: "Hives", severity: null },
                ],
                medications: [{ name: "Metformin", dosage: "500mg" }],
            },
        });
        expect(success).toHaveBeenCalledWith(
            "Patient added successfully",
            "Ada Obi has been registered. Kemi Olusanya has been asked to complete the assessment.",
        );
    }, 30_000);

    it("refuses a proof of address in the wrong format (AC-3)", async () => {
        renderPatients(<PatientFormScreen />);
        // A drop, because the file picker already leaves these out.
        fireEvent.drop(uploader(), {
            dataTransfer: { files: [bill("bill.docx", "application/msword")] },
        });
        expect(
            await screen.findByText(
                "bill.docx is not a PNG, JPEG, JPG, PDF file",
            ),
        ).toBeVisible();
    });

    it("has no accessibility problems", async () => {
        renderPatients(<PatientFormScreen />);
        expect(await a11yProblems()).toEqual([]);
    });
});

describe("Edit Patient", () => {
    it("keeps Save Changes blocked until something changes, then saves (AC-3)", async () => {
        const user = renderPatients(<EditPatientScreen patientId="pc-119" />);
        expect(box("First Name")).toHaveValue("Uche");
        expect(button("Save Changes")).toHaveAttribute("aria-disabled", "true");

        await replace(user, box("Home Address"), "2 New Road");
        await user.click(button("Save Changes"));

        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/patients/pc-119"),
        );
        expect(patientNow("pc-119")).toMatchObject({
            address: "2 New Road",
            phone: "+2347012345678",
            status: "CARE_ACTIVE",
        });
        expect(success).toHaveBeenCalledWith(
            "Patient record updated",
            "Uche Okonkwo is up to date.",
        );
    });

    it("shows what is on the health profile and saves changes to it (AC-15)", async () => {
        const before = patientNow("pc-119").health;
        const user = renderPatients(<EditPatientScreen patientId="pc-119" />);
        await user.click(button("Remove Post-operative hip recovery"));
        await user.click(button("Edit Ramipril"));
        const dose = await dialog("Medication List");
        await replace(user, dose.getByLabelText("Dosage"), "5 mg");
        await user.click(button("Save Medication"));
        await closed();
        await user.click(button("Save Changes"));

        await waitFor(() => expect(push).toHaveBeenCalled());
        const { health } = patientNow("pc-119");
        expect(health.diagnoses).toEqual([before.diagnoses[0]]);
        // The route and time the form does not ask for are kept.
        expect(health.medications[0]).toMatchObject({
            dosage: "5 mg",
            route: "ORAL",
            time: "10:00",
        });
        expect(health.medications[1]).toBe(before.medications[1]);
        expect(health.allergies).toEqual(before.allergies);
        expect(health.conflict).toEqual(before.conflict);
    });

    it("drops the mobility aid and allergies once they no longer apply (AC-15)", async () => {
        const user = renderPatients(<EditPatientScreen patientId="pc-119" />);
        await user.click(yesNo("Is patient able to walk?", "Yes"));
        await user.click(yesNo("Any known allergies?", "No"));
        expect(
            screen.queryByRole("button", { name: "Mobility aid required" }),
        ).not.toBeInTheDocument();
        await user.click(button("Save Changes"));

        await waitFor(() => expect(push).toHaveBeenCalled());
        const patient = patientNow("pc-119");
        expect(patient.mobilityAids).toEqual([]);
        expect(patient.health.allergies).toEqual([]);
        expect(patient.health.conflict).toBeNull();
    });

    it("lets no known conditions stand only on its own (AC-15)", async () => {
        const user = renderPatients(<EditPatientScreen patientId="pc-127" />);
        await user.click(button("Conditions"));
        const form = await dialog("Medical Conditions");
        const tick = (name: string) => form.getByRole("checkbox", { name });
        await user.click(tick("No known medical conditions"));
        expect(tick("Asthma")).not.toBeChecked();
        await user.click(tick("Diabetes"));
        expect(tick("No known medical conditions")).not.toBeChecked();
        expect(tick("Diabetes")).toBeChecked();
    });

    it("removes the proof of address and asks for another (AC-3)", async () => {
        const user = renderPatients(<EditPatientScreen patientId="pc-119" />);
        await user.click(button("Remove Utility_bill_Uche_Okonkwo.pdf"));
        expect(button("Save Changes")).toHaveAttribute("aria-disabled", "true");
        expect(uploader()).toHaveFocus();
    });

    it("has no accessibility problems", async () => {
        renderPatients(<EditPatientScreen patientId="pc-119" />);
        expect(await a11yProblems()).toEqual([]);
    });

    it("refuses a wrong email, NIN and phone number, and says why (AC-3)", async () => {
        const user = renderPatients(<EditPatientScreen patientId="pc-119" />);
        await replace(user, box("Email Address"), "bad");
        await replace(user, box("NIN"), "123");
        await replace(user, phones()[1], "801");
        await user.click(button("Save Changes"));

        expect(
            await screen.findByText(
                "Enter an email address like name@example.com",
            ),
        ).toBeVisible();
        expect(
            screen.getByText("NIN must contain exactly 11 digits."),
        ).toBeVisible();
        expect(screen.getByText("Enter 10 digits")).toBeVisible();
        expect(box("NIN")).toBeInvalid();
        expect(box("NIN")).toHaveAccessibleDescription(
            "NIN must contain exactly 11 digits.",
        );
        expect(push).not.toHaveBeenCalled();
        expect(readPatientsStub()).toBe(PATIENTS_STUB);
    });

    it.each(["pc-126", "nobody"])(
        "shows not found for a discharged or unknown patient: %s (AC-14)",
        patientId => {
            vi.spyOn(console, "error").mockImplementationOnce(() => {});
            expect(() =>
                renderPatients(<EditPatientScreen patientId={patientId} />),
            ).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/);
        },
    );
});
