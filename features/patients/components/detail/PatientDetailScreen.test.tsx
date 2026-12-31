import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    choose,
    dialog,
    patientNow,
    READ_ONLY,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import {
    PATIENTS_STUB,
    setPatientsStub,
} from "@/features/patients/stubs/patients";
import { a11yProblems } from "@/features/training/components/training.test-utils";
import { notify } from "@/lib/notify";

import { PatientDetailScreen } from "./PatientDetailScreen";

// covers: spec 0031 AC-4 to AC-14, Figma 4676:99995 to 4676:112290

vi.mock("@/features/clinical/components/ClinicalBits", async original => ({
    ...(await original<object>()),
    wait: () => Promise.resolve(),
}));

const success = vi.spyOn(notify, "success");
const open = (patientId: string, tab = "overview", email?: string) =>
    renderPatients(<PatientDetailScreen patientId={patientId} />, {
        search: `?tab=${tab}`,
        email,
    });
const rows = () =>
    within(screen.getByRole("table")).getAllByRole("row").slice(1);
const gone = (role: "dialog" | "alertdialog") =>
    waitFor(() => expect(screen.queryByRole(role)).not.toBeInTheDocument());

const TABS = [
    "overview",
    "assessment",
    "care-plan",
    "health",
    "visits",
    "emar",
    "family",
    "consents",
];

beforeEach(() => {
    setPatientsStub(PATIENTS_STUB);
    success.mockClear();
});

describe("the patient page", () => {
    it("opens Overview first and switches between eight tabs (AC-4)", async () => {
        const user = renderPatients(<PatientDetailScreen patientId="pc-119" />);
        expect(screen.getAllByRole("tab")).toHaveLength(8);
        expect(screen.getByText("**** **** 7438")).toBeVisible();

        await user.click(screen.getByRole("tab", { name: "Consents" }));
        expect(
            await screen.findByText("Patient consent history"),
        ).toBeVisible();
    });

    it("opens the tab the URL names (AC-4)", () => {
        open("pc-119", "health");
        expect(
            screen.getByRole("tab", { name: "Health profile" }),
        ).toHaveAttribute("aria-selected", "true");
    });

    it("shows not found for an unknown patient (AC-14)", () => {
        vi.spyOn(console, "error").mockImplementationOnce(() => {});
        expect(() => open("nobody")).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/);
    });

    it.each(TABS)("has no accessibility problems on %s", async tab => {
        open("pc-119", tab);
        expect(await a11yProblems()).toEqual([]);
    });

    it.each(TABS)("shows a read only user no action on %s (AC-12)", tab => {
        open("pc-119", tab, READ_ONLY);
        expect(screen.getAllByRole("tab").length).toBeGreaterThanOrEqual(8);
        expect(
            screen.queryByRole("link", { name: /^Edit/ }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole("button", {
                name: /^(Add|Edit|Remove|Link|Approve|Revoke|Record|Review)/,
            }),
        ).not.toBeInTheDocument();
    });

    it("offers a read only user the export but not the discharge (AC-12)", async () => {
        const user = open("pc-119", "overview", READ_ONLY);
        await user.click(button("More actions"));
        expect(
            await screen.findByRole("menuitem", {
                name: "Export patient record",
            }),
        ).toBeVisible();
        expect(
            screen.queryByRole("menuitem", { name: "Discharge patient" }),
        ).not.toBeInTheDocument();
    });
});

describe("Assessment and empty states", () => {
    it("reminds the supervisor while the assessment is open (AC-13)", async () => {
        const user = open("pc-127", "assessment");
        expect(screen.getByText("Assessment not yet completed")).toBeVisible();
        await user.click(button("Send reminder"));
        await waitFor(() =>
            expect(success).toHaveBeenCalledWith(
                "Reminder sent",
                "Esther Taiwo has been reminded to complete the assessment.",
            ),
        );
    });

    it("offers to create the first care plan (AC-13)", () => {
        open("pc-124", "care-plan");
        expect(screen.getByText("No care plan has been created")).toBeVisible();
        expect(
            screen.getByRole("link", { name: "Create Care Plan" }),
        ).toHaveAttribute("href", "/patients/care-plan/pc-124");
    });
});

describe("Care plan", () => {
    it("approves the draft after a confirmation (AC-5)", async () => {
        const user = open("pc-119", "care-plan");
        await user.click(button("Approve"));
        const confirm = await dialog("Approve Care Plan?");
        await user.click(
            confirm.getByRole("button", { name: "Approve Care Plan" }),
        );

        await gone("alertdialog");
        expect(patientNow("pc-119").carePlans[0]).toMatchObject({
            version: 2,
            status: "APPROVED",
            approvedBy: { role: "Tenant Admin" },
        });
        expect(
            screen.queryByRole("button", { name: "Approve" }),
        ).not.toBeInTheDocument();
        expect(success).toHaveBeenCalledWith(
            "Care plan approved successfully",
            expect.stringContaining("Version 2 is approved."),
        );
    });

    it("starts care once the first plan is approved (AC-5)", async () => {
        const [plan] = patientNow("pc-128").carePlans;
        setPatientsStub(
            PATIENTS_STUB.map(p =>
                p.id === "pc-124"
                    ? { ...p, carePlans: [{ ...plan, status: "DRAFT" }] }
                    : p,
            ),
        );
        const user = open("pc-124", "care-plan");
        await user.click(button("Approve"));
        const confirm = await dialog("Approve Care Plan?");
        await user.click(
            confirm.getByRole("button", { name: "Approve Care Plan" }),
        );
        await waitFor(() =>
            expect(patientNow("pc-124").status).toBe("CARE_ACTIVE"),
        );
    });

    it("opens an older version in a sheet (AC-5)", async () => {
        const user = open("pc-119", "care-plan");
        await user.click(button("View version 1"));
        const sheet = await dialog("Care Plan — Version 1");
        expect(sheet.getByText("Three times a week")).toBeVisible();
    });
});

describe("Health profile", () => {
    it("adds, updates and removes conditions (AC-6)", async () => {
        const user = open("pc-128", "health");
        await user.click(button("Add diagnosis"));
        const add = await dialog("Add New Conditions");
        // One already on the record cannot be added twice.
        expect(
            add.queryByRole("checkbox", { name: "Hypertension" }),
        ).not.toBeInTheDocument();
        await user.click(add.getByRole("checkbox", { name: "Asthma" }));
        await user.click(add.getByRole("button", { name: "Save Conditions" }));
        await gone("dialog");
        expect(screen.getByText("Asthma")).toBeVisible();

        await user.click(button("Edit Asthma"));
        const edit = await dialog("Update Medical Conditions");
        expect(
            edit.getByRole("button", { name: "Save Changes" }),
        ).toHaveAttribute("aria-disabled", "true");
        await user.click(edit.getByRole("checkbox", { name: "Asthma" }));
        await user.click(edit.getByRole("checkbox", { name: "Stroke" }));
        await user.click(edit.getByRole("button", { name: "Save Changes" }));
        await gone("dialog");
        expect(screen.queryByText("Asthma")).not.toBeInTheDocument();

        await user.click(button("Remove Stroke"));
        const remove = await dialog("Remove condition?");
        await user.click(remove.getByRole("button", { name: "Remove" }));
        await gone("alertdialog");
        expect(patientNow("pc-128").health.diagnoses).toMatchObject([
            {
                name: "Hypertension",
                notes: "Blood pressure requires regular monitoring",
            },
            { name: "Post-operative hip recovery" },
        ]);
    }, 15_000);

    it("adds a medication and an allergy (AC-6)", async () => {
        const user = open("pc-128", "health");
        await user.click(button("Add medication"));
        const dose = await dialog("Add New Medication");
        await user.type(dose.getByLabelText("Medication Name"), "Metformin");
        await user.type(dose.getByLabelText("Dosage"), "500mg");
        await user.type(dose.getByLabelText("Frequency"), "Twice daily");
        await user.click(dose.getByRole("button", { name: "Save Medication" }));
        await gone("dialog");

        await user.click(button("Add allergy"));
        const allergy = await dialog("Add New Allergy");
        await user.type(allergy.getByLabelText("Allergy Name"), "Latex");
        await user.type(allergy.getByLabelText("Reaction"), "Hives");
        await choose(user, "Severity", "Low");
        await user.click(allergy.getByRole("button", { name: "Save Allergy" }));
        await gone("dialog");

        const { medications, allergies } = patientNow("pc-128").health;
        expect(medications.at(-1)).toMatchObject({
            name: "Metformin",
            author: "CLINICIAN",
        });
        expect(allergies.at(-1)).toMatchObject({
            name: "Latex",
            severity: "LOW",
        });
    }, 15_000);

    it("updates the mobility level and its note (AC-6)", async () => {
        const user = open("pc-128", "health");
        await user.click(button(/^Edit mobility/i));
        const form = await dialog("Update Mobility Status");
        await choose(user, "Mobility Status", "Independent");
        await user.type(form.getByLabelText("Reason for Update"), "Recovered");
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        await gone("dialog");
        expect(patientNow("pc-128").health.mobility).toMatchObject({
            level: "INDEPENDENT",
            notes: "Recovered",
        });
    });

    it("removes a device after a confirmation (AC-6)", async () => {
        const user = open("pc-128", "health");
        await user.click(button("Remove Glucose monitor"));
        const remove = await dialog("Remove biometric device?");
        await user.click(remove.getByRole("button", { name: "Remove" }));
        await gone("alertdialog");
        expect(
            patientNow("pc-128").health.devices.map(device => device.id),
        ).toEqual(["BP-0241"]);
    });

    it("gives focus back when a dialog is dismissed (AC-6)", async () => {
        const user = open("pc-128", "health");
        await user.click(button("Add diagnosis"));
        await dialog("Add New Conditions");
        await waitFor(() =>
            expect(
                screen.getByRole("dialog").contains(document.activeElement),
            ).toBe(true),
        );
        await user.keyboard("{Escape}");
        await gone("dialog");
        await waitFor(() => expect(button("Add diagnosis")).toHaveFocus());
    });

    it.each([
        ["Keep clinical information", "HIGH"],
        ["Use patient information after verification", "LOW"],
    ])("settles the conflict with: %s (AC-7)", async (decision, severity) => {
        const user = open("pc-119", "health");
        // The record in use, then what the patient sent in.
        expect(screen.getAllByText("Penicillin")).toHaveLength(2);
        await user.click(button("Review conflict"));
        const sheet = await dialog("Review Patient Update");
        await user.click(
            sheet.getByRole("radio", { name: new RegExp(decision) }),
        );
        const confirm = sheet.getByRole("button", { name: "Confirm Decision" });
        expect(confirm).toHaveAttribute("aria-disabled", "true");
        await user.type(sheet.getByLabelText("Review note"), "Checked");
        await user.click(
            sheet.getByRole("button", { name: "Confirm Decision" }),
        );

        await gone("dialog");
        expect(screen.getAllByText("Penicillin")).toHaveLength(1);
        const { conflict, allergies } = patientNow("pc-119").health;
        expect(conflict).toBeNull();
        expect(allergies[0].severity).toBe(severity);
        expect(
            screen.queryByText("1 patient update needs review"),
        ).not.toBeInTheDocument();
    });
});

describe("Care request", () => {
    it("shows the tab only for a patient who asked for care (AC-16)", () => {
        open("pc-119", "care-request");
        expect(
            screen.queryByRole("tab", { name: "Care request" }),
        ).not.toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute(
            "aria-selected",
            "true",
        );
    });

    it.each([
        ["pc-124", "You can now proceed with creating"],
        ["pc-127", "once the assessment is complete"],
    ])("approves the request of %s (AC-16)", async (id, text) => {
        const user = open(id, "care-request");
        expect(await a11yProblems()).toEqual([]);
        await user.click(button("Approve"));
        await waitFor(() =>
            expect(success).toHaveBeenCalledWith(
                "Care request approved",
                expect.stringContaining(text),
            ),
        );
        expect(patientNow(id).careRequest).toMatchObject({
            status: "APPROVED",
            decidedBy: { role: "Tenant Admin" },
        });
        expect(
            screen.queryByRole("button", { name: "Decline" }),
        ).not.toBeInTheDocument();
    });

    it("declines with a reason (AC-16)", async () => {
        const user = open("pc-127", "care-request");
        await user.click(button("Decline"));
        const form = await dialog("Decline Care Request");
        const send = () =>
            form.getByRole("button", { name: "Decline Request" });
        expect(send()).toHaveAttribute("aria-disabled", "true");
        await user.type(form.getByLabelText("Reason for Declining"), "Too far");
        await user.click(send());
        await gone("dialog");
        expect(patientNow("pc-127").careRequest).toMatchObject({
            status: "DECLINED",
            reason: "Too far",
        });
        expect(screen.getByText("Too far")).toBeVisible();
        expect(success).toHaveBeenCalledWith(
            "Care request declined",
            expect.any(String),
        );
    });

    it("leaves the request waiting when the decline is cancelled (AC-16)", async () => {
        const user = open("pc-127", "care-request");
        await user.click(button("Decline"));
        const form = await dialog("Decline Care Request");
        await user.type(form.getByLabelText("Reason for Declining"), "Too far");
        await user.click(form.getByRole("button", { name: "Cancel" }));
        await gone("dialog");
        expect(patientNow("pc-127").careRequest?.status).toBe("PENDING");
        expect(button("Approve")).toBeVisible();
        expect(success).not.toHaveBeenCalled();
    });

    it("shows a read only user no decision (AC-12)", () => {
        open("pc-127", "care-request", READ_ONLY);
        expect(screen.getByText("Preferred schedule")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: /^(Approve|Decline)$/ }),
        ).not.toBeInTheDocument();
    });
});

describe("Visit history and eMAR", () => {
    it("narrows visits to the missed ones (AC-8)", async () => {
        const user = open("pc-119", "visits");
        expect(rows()).toHaveLength(4);
        await user.click(screen.getByRole("tab", { name: "Missed" }));
        await waitFor(() => expect(rows()).toHaveLength(1));
        expect(rows()[0]).toHaveTextContent("VIS-00098");
    });

    it("lists each medication with today's status, and no tabs (AC-8)", () => {
        open("pc-119", "emar");
        expect(rows()).toHaveLength(4);
        expect(rows()[1]).toHaveTextContent("5mg (Oral)");
        expect(rows()[1]).toHaveTextContent("Twice daily · 10:00 & 18:00");
        expect(rows()[1]).toHaveTextContent("Clinical Manager");
        expect(rows()[1]).toHaveTextContent("Missed");
        expect(
            screen.getByRole("region", {
                name: "Electronic Medication Administration Record (eMAR)",
            }),
        ).toBeVisible();
        expect(button("Next")).toBeVisible();
    });
});

describe("Family members", () => {
    it("invites a person, then revokes their access (AC-9)", async () => {
        const user = open("pc-119", "family");
        await user.click(button("Add family member"));
        const add = await dialog("Add Family Member");
        await user.type(add.getByLabelText("Full Name"), "Jacob Okonkwo");
        await user.type(add.getByLabelText("Email Address"), "jac@example.com");
        await choose(user, "Relationship to Patient", "Brother");
        await user.click(add.getByRole("button", { name: "Send Invitation" }));
        await gone("dialog");
        expect(screen.getByRole("row", { name: /Jacob/ })).toHaveTextContent(
            "Pending",
        );

        await user.click(button("Revoke access for Jacob Okonkwo"));
        const revoke = await dialog("Revoke family member access?");
        await user.click(revoke.getByRole("button", { name: "Revoke Access" }));
        await gone("alertdialog");
        expect(
            screen.queryByRole("row", { name: /Jacob/ }),
        ).not.toBeInTheDocument();
    }, 15_000);

    it("refuses an email that already has access, in any case (AC-9)", async () => {
        const user = open("pc-119", "family");
        await user.click(button("Add family member"));
        const add = await dialog("Add Family Member");
        await user.type(add.getByLabelText("Full Name"), "Sarah");
        await user.type(
            add.getByLabelText("Email Address"),
            "Sarah.Okonkwo@example.com",
        );
        await choose(user, "Relationship to Patient", "Wife");
        await user.click(add.getByRole("button", { name: "Send Invitation" }));
        expect(
            await add.findByText(
                "This person already has access or an invitation",
            ),
        ).toBeVisible();
        expect(patientNow("pc-119").family).toHaveLength(3);
    });
});

describe("Consents", () => {
    it("records a withdrawal with its reason and keeps the history (AC-10)", async () => {
        const user = open("pc-119", "consents");
        await user.click(button("Record withdrawal of Care Consent"));
        const form = await dialog("Record Consent Withdrawal");
        const confirm = form.getByRole("button", {
            name: "Confirm Withdrawal",
        });
        expect(confirm).toHaveAttribute("aria-disabled", "true");
        await user.type(
            form.getByLabelText("Withdrawal Reason / Notes"),
            "Asked to stop",
        );
        await user.click(
            form.getByRole("button", { name: "Confirm Withdrawal" }),
        );
        await gone("dialog");

        const { consents } = patientNow("pc-119");
        expect(consents).toHaveLength(4);
        expect(consents[0]).toMatchObject({
            ref: "EVT-9047",
            type: "CARE",
            status: "WITHDRAWN",
            reason: "Asked to stop",
        });
        expect(
            screen.queryByRole("button", {
                name: "Record withdrawal of Care Consent",
            }),
        ).not.toBeInTheDocument();
    });
});

describe("Discharge", () => {
    beforeEach(() => {
        vi.useFakeTimers({
            toFake: ["Date"],
            now: new Date("2026-12-15T09:00:00Z"),
        });
        return () => vi.useRealTimers();
    });

    const start = async (patientId: string) => {
        const user = open(patientId);
        await user.click(button("More actions"));
        await user.click(
            await screen.findByRole("menuitem", { name: "Discharge patient" }),
        );
        return user;
    };

    it("takes the details, then a confirmation, then locks the record (AC-11)", async () => {
        const user = await start("pc-119");
        const form = await dialog("Discharge Patient");
        await choose(user, "Discharge Reason", "Care no longer required");
        await user.click(form.getByLabelText("Discharge Date"));
        await user.click(
            await screen.findByRole("button", { name: /10 December 2026/ }),
        );
        await user.type(
            form.getByLabelText("Discharge Summary Note"),
            "Recovered",
        );
        await user.click(
            form.getByRole("button", { name: "Discharge Patient" }),
        );

        const confirm = await dialog("Confirm patient discharge");
        expect(patientNow("pc-119").status).toBe("CARE_ACTIVE");
        await waitFor(() =>
            expect(
                screen
                    .getByRole("alertdialog")
                    .contains(document.activeElement),
            ).toBe(true),
        );
        await user.click(
            confirm.getByRole("button", { name: "Yes, Discharge Patient" }),
        );

        await gone("alertdialog");
        expect(patientNow("pc-119")).toMatchObject({
            status: "INACTIVE",
            family: [],
            discharge: {
                reason: "Care no longer required",
                date: "2026-12-10",
                note: "Recovered",
            },
        });
        expect(screen.getByText("Discharge details")).toBeVisible();
        expect(
            screen.queryByRole("link", { name: "Edit" }),
        ).not.toBeInTheDocument();
    }, 15_000);

    it("stops while a visit is in progress and links to it (AC-11)", async () => {
        await start("pc-127");
        const blocked = within(
            (await screen.findByText("Active Visit Detected")).closest(
                "[role]",
            ) as HTMLElement,
        );
        expect(
            blocked.getByRole("link", { name: "View Visit" }),
        ).toHaveAttribute("href", "/visits/VIS-00163");
        expect(patientNow("pc-127").status).toBe("AWAITING_ASSESSMENT");
    });
});
