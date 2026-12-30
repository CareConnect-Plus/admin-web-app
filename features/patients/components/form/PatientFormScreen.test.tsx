import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    choose,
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

// covers: spec 0031 AC-3, Figma 4458:48195 to 4458:48466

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
        });
        expect(success).toHaveBeenCalledWith(
            "Patient added successfully",
            "Ada Obi has been registered. Kemi Olusanya has been asked to complete the assessment.",
        );
    }, 15_000);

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
