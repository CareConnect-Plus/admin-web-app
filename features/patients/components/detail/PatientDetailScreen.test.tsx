import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    choose,
    dialog,
    notFoundPage,
    patientNow,
    READ_ONLY,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { a11yProblems } from "@/features/training/components/training.test-utils";
import { apiUrl } from "@/lib/api/url";
import { downloadBlob } from "@/lib/csv";
import { notify } from "@/lib/notify";
import { mockPatientId } from "@/mocks/fixtures/patients";
import { server } from "@/mocks/node";
import { apiError } from "@/mocks/respond";

import { CareRequestTab } from "./CareRequestTab";
import { PatientDetailScreen } from "./PatientDetailScreen";

// covers: spec 0031 AC-4 to AC-14, AC-16, AC-18 to AC-22, AC-24, Figma 4676:99995 to 4676:112290

vi.mock("@/lib/csv", async original => ({
    ...(await original<object>()),
    downloadBlob: vi.fn(),
}));

const success = vi.spyOn(notify, "success");
const failure = vi.spyOn(notify, "error");
/** Opens PC-000`n` on a tab, once everything has loaded. */
const open = async (n: number, tab = "overview", email?: string) => {
    const user = await renderPatients(
        <PatientDetailScreen patientId={mockPatientId(n)} />,
        { search: `?tab=${tab}`, email },
    );
    await screen.findAllByRole("tab");
    await settled();
    return user;
};
const rows = () =>
    within(screen.getByRole("table")).getAllByRole("row").slice(1);
const gone = (role: "dialog" | "alertdialog") =>
    waitFor(() => expect(screen.queryByRole(role)).not.toBeInTheDocument());

/** A dialog's button, once its check is done. */
const ready = async (
    within: Awaited<ReturnType<typeof dialog>>,
    name: string,
) => {
    const found = await within.findByRole("button", { name });
    await waitFor(() => expect(found).toBeEnabled());
    return found;
};
/** Removes a health record with a reason. */
const removeFor = async (
    user: Awaited<ReturnType<typeof open>>,
    title: string,
    reason: string,
) => {
    const form = await dialogNamed(title);
    expect(form.getByRole("button", { name: "Remove" })).toBeDisabled();
    await user.type(form.getByLabelText("Reason for Removal"), reason);
    await user.click(form.getByRole("button", { name: "Remove" }));
    await gone("dialog");
};
const dialogNamed = async (name: string) =>
    within(await screen.findByRole("dialog", { name }));
const clashDialog = async () =>
    within(
        await screen.findByRole("alertdialog", {
            name: "Someone else changed this record",
        }),
    );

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
    success.mockClear();
    failure.mockClear();
});

describe("the patient page", () => {
    it("opens Overview first and switches between eight tabs (AC-4)", async () => {
        const user = await open(119);
        expect(screen.getAllByRole("tab")).toHaveLength(8);
        expect(screen.getByText("**** **** 7438")).toBeVisible();

        await user.click(screen.getByRole("tab", { name: "Consents" }));
        expect(
            await screen.findByText("Patient consent history"),
        ).toBeVisible();
    });

    it("opens the tab the URL names (AC-4)", async () => {
        await open(119, "health");
        expect(
            screen.getByRole("tab", { name: "Health profile" }),
        ).toHaveAttribute("aria-selected", "true");
    });

    it("shows not found for an unknown patient (AC-14)", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        await renderPatients(<PatientDetailScreen patientId="nobody" />);
        expect(await notFoundPage()).toBeVisible();
        vi.mocked(console.error).mockRestore();
    });

    it("says so when the patient does not load (AC-13)", async () => {
        server.use(
            http.get(apiUrl("/api/v1/admin/tenant/patients/:id"), () =>
                apiError(500, "INTERNAL", "Try later."),
            ),
        );
        await renderPatients(
            <PatientDetailScreen patientId={mockPatientId(119)} />,
        );
        expect(
            await screen.findByText("We could not load this patient"),
        ).toBeVisible();
    });

    it("downloads the record the API sends (AC-4)", async () => {
        const user = await open(119);
        await user.click(button("More actions"));
        await user.click(
            await screen.findByRole("menuitem", {
                name: "Export patient record",
            }),
        );
        await waitFor(() => expect(downloadBlob).toHaveBeenCalledOnce());
        const [name, file] = vi.mocked(downloadBlob).mock.calls[0];
        expect(name).toBe("patient-PC-000119.csv");
        expect(file.size).toBeGreaterThan(0);
    });

    it.each(TABS)("has no accessibility problems on %s", async tab => {
        await open(119, tab);
        expect(await a11yProblems()).toEqual([]);
    });

    it.each(TABS)(
        "shows a read only user no action on %s (AC-12)",
        async tab => {
            await open(119, tab, READ_ONLY);
            expect(screen.getAllByRole("tab").length).toBeGreaterThanOrEqual(8);
            expect(
                screen.queryByRole("link", { name: /^Edit/ }),
            ).not.toBeInTheDocument();
            expect(
                screen.queryByRole("button", {
                    name: /^(Add|Edit|Remove|Link|Approve|Revoke|Record|Review)/,
                }),
            ).not.toBeInTheDocument();
        },
    );

    it("offers a read only user no export and no empty menu (AC-24)", async () => {
        await open(119, "overview", READ_ONLY);
        expect(
            screen.queryByRole("button", { name: "More actions" }),
        ).not.toBeInTheDocument();
    });

    it("still exports a discharged patient, and nothing else (AC-24)", async () => {
        const user = await open(126);
        await user.click(button("More actions"));
        expect(
            (await screen.findAllByRole("menuitem")).map(i => i.textContent),
        ).toEqual(["Export patient record"]);
    });
});

describe("Assessment and empty states", () => {
    it("reminds the supervisor while the assessment is open (AC-13)", async () => {
        const user = await open(127, "assessment");
        expect(screen.getByText("Assessment not yet completed")).toBeVisible();
        await user.click(button("Send reminder"));
        await waitFor(() =>
            expect(success).toHaveBeenCalledWith(
                "Reminder sent",
                "Esther Taiwo has been reminded to complete the assessment.",
            ),
        );
    });

    it("offers to create the first care plan (AC-13)", async () => {
        await open(124, "care-plan");
        expect(screen.getByText("No care plan has been created")).toBeVisible();
        expect(
            screen.getByRole("link", { name: "Create Care Plan" }),
        ).toHaveAttribute("href", `/patients/care-plan/${mockPatientId(124)}`);
    });
});

describe("Care plan", () => {
    it("approves the draft after a confirmation (AC-5)", async () => {
        const user = await open(119, "care-plan");
        await user.click(button("Approve"));
        const confirm = await dialog("Approve Care Plan?");
        await user.click(await ready(confirm, "Approve Care Plan"));

        await gone("alertdialog");
        expect(
            patientNow(119).plans.map(({ version }) => version.status),
        ).toEqual(["ACTIVE", "SUPERSEDED"]);
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: "Approve" }),
            ).not.toBeInTheDocument(),
        );
        expect(success).toHaveBeenCalledWith(
            "Care plan approved successfully",
            expect.stringContaining("Version 2 is approved."),
        );
    });

    it("starts care once the first plan is approved (AC-5)", async () => {
        const [plan] = patientNow(128).plans;
        patientNow(124).plans = [
            { ...plan, version: { ...plan.version, status: "DRAFT" } },
        ];
        const user = await open(124, "care-plan");
        await user.click(button("Approve"));
        const confirm = await dialog("Approve Care Plan?");
        await user.click(await ready(confirm, "Approve Care Plan"));
        await waitFor(() =>
            expect(patientNow(124).detail.careStatus).toBe("CARE_ACTIVE"),
        );
    });

    it("opens an older version in a sheet (AC-5)", async () => {
        const user = await open(119, "care-plan");
        await user.click(button("View version 1"));
        const sheet = await dialog("Care Plan — Version 1");
        expect(await sheet.findByText("Three times a week")).toBeVisible();
    });
});

describe("Approving safely (AC-18)", () => {
    const start = async (n = 119) => {
        const user = await open(n, "care-plan");
        await user.click(button("Approve"));
        return { user, confirm: await dialog("Approve Care Plan?") };
    };

    it("does not warn about the medication of the plan it replaces", async () => {
        const { confirm } = await start();
        await ready(confirm, "Approve Care Plan");
        expect(confirm.queryByRole("status")).not.toBeInTheDocument();
    });

    it("names one already taken, and one that would come back", async () => {
        const { plans, health } = patientNow(119);
        // A new list: the mock's two versions share one.
        plans[0].plan.medications = [
            ...(plans[0].plan.medications ?? []),
            { name: " metformin " },
        ];
        health.medications[0].name = "Metformin"; // It was Ramipril.
        const { user, confirm } = await start();
        const approve = await ready(confirm, "Approve Care Plan");
        expect(
            confirm.getByText("metformin. Approving may add it twice."),
        ).toBeVisible();
        expect(
            confirm.getByText("Ramipril. Approving adds it again."),
        ).toBeVisible();
        await user.click(approve);
        await gone("alertdialog");
        expect(patientNow(119).plans[0].version.status).toBe("ACTIVE");
    });

    it("says when it could not check, and still approves", async () => {
        const { user, confirm } = await (async () => {
            const user = await open(119, "care-plan");
            server.use(
                http.get(
                    apiUrl("/api/v1/admin/tenant/patients/:id/health-profile"),
                    () => apiError(403, "FORBIDDEN", "No."),
                ),
            );
            await user.click(button("Approve"));
            return { user, confirm: await dialog("Approve Care Plan?") };
        })();
        const approve = await ready(confirm, "Approve Care Plan");
        expect(confirm.getByText("Medication list not checked")).toBeVisible();
        await user.click(approve);
        await gone("alertdialog");
        expect(patientNow(119).plans[0].version.status).toBe("ACTIVE");
    });

    it("shows a warning that came up while it was open before approving", async () => {
        const { user, confirm } = await start();
        const approve = await ready(confirm, "Approve Care Plan");
        patientNow(119).health.medications[0].name = "Metformin"; // It was Ramipril.
        await user.click(approve);
        expect(
            await confirm.findByText("Ramipril. Approving adds it again."),
        ).toBeVisible();
        expect(patientNow(119).plans[0].version.status).toBe("DRAFT");

        await user.click(await ready(confirm, "Approve Care Plan"));
        await gone("alertdialog");
        expect(patientNow(119).plans[0].version.status).toBe("ACTIVE");
    });

    it("offers no approval until the draft loads", async () => {
        const user = await open(119, "care-plan");
        server.use(
            http.get(
                apiUrl("/api/v1/admin/tenant/patients/:id/care-plans/:planId"),
                () => apiError(403, "FORBIDDEN", "No."),
            ),
        );
        await user.click(button("Approve"));
        const confirm = await dialog("Approve Care Plan?");
        expect(
            await confirm.findByText("We could not load this draft"),
        ).toBeVisible();
        expect(
            confirm.queryByRole("button", { name: "Approve Care Plan" }),
        ).not.toBeInTheDocument();

        server.resetHandlers();
        await user.click(confirm.getByRole("button", { name: "Try again" }));
        await ready(confirm, "Approve Care Plan");
    });

    it.each(["before the dialog opens", "while it is open"])(
        "never approves a draft that changed %s",
        async when => {
            const change = () => {
                const [draft] = patientNow(119).plans;
                draft.version.updatedAt = "2026-12-20T09:00:00Z";
            };
            const user = await open(119, "care-plan");
            if (when.startsWith("before")) change();
            await user.click(button("Approve"));
            const confirm = await dialog("Approve Care Plan?");
            if (when.startsWith("while")) {
                const approve = await ready(confirm, "Approve Care Plan");
                change();
                await user.click(approve);
            }
            await user.click(
                await confirm.findByRole("button", { name: "Reload" }),
            );
            await gone("alertdialog");
            expect(patientNow(119).plans[0].version.status).toBe("DRAFT");
        },
    );
});

describe("Health profile changed by someone else (AC-22)", () => {
    const editRamipril = async () => {
        const user = await open(128, "health");
        await user.click(button("Edit Ramipril"));
        const form = await dialog("Update Medication");
        await user.type(form.getByLabelText("Reason for Update"), "Review");
        return { user, form };
    };

    it("reloads the new dose, or saves over it when asked", async () => {
        const { user, form } = await editRamipril();
        const [ramipril] = patientNow(128).health.medications;
        ramipril.dosage = "5 mg";
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        await user.click(
            (await clashDialog()).getByRole("button", { name: "Reload" }),
        );
        await gone("alertdialog");
        expect(ramipril.dosage).toBe("5 mg");
        await waitFor(() =>
            expect(form.getByLabelText("Dosage")).toHaveValue("5 mg"),
        );

        ramipril.dosage = "7.5 mg";
        await user.type(form.getByLabelText("Reason for Update"), "Again");
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        await user.click(
            (await clashDialog()).getByRole("button", { name: "Save anyway" }),
        );
        await gone("dialog");
        expect(patientNow(128).health.medications[0].dosage).toBe("5 mg");
    }, 15_000);

    it("offers only Reload when the record is gone", async () => {
        const { user, form } = await editRamipril();
        patientNow(128).health.medications.shift();
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        const clash = await clashDialog();
        expect(
            clash.queryByRole("button", { name: "Save anyway" }),
        ).not.toBeInTheDocument();
        await user.click(clash.getByRole("button", { name: "Reload" }));
        await gone("dialog");
        expect(screen.queryByText("Ramipril")).not.toBeInTheDocument();
    });

    it("saves nothing when the check fails", async () => {
        const { user, form } = await editRamipril();
        server.use(
            http.get(
                apiUrl("/api/v1/admin/tenant/patients/:id/health-profile"),
                () => apiError(403, "FORBIDDEN", "No."),
            ),
        );
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        await waitFor(() =>
            expect(failure).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(form.getByLabelText("Reason for Update")).toHaveValue("Review");
    });

    it("asks before replacing someone else's allergy change", async () => {
        const user = await open(128, "health");
        await user.click(button("Edit Penicillin"));
        const form = await dialog("Update Allergy");
        await user.type(form.getByLabelText("Reason for Update"), "Review");
        const [penicillin] = patientNow(128).health.allergies;
        penicillin.reaction = "Anaphylaxis";
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        await clashDialog();
        await user.keyboard("{Escape}");
        await gone("alertdialog");
        expect(form.getByLabelText("Reason for Update")).toHaveValue("Review");
        expect(patientNow(128).health.allergies[0].reaction).toBe(
            "Anaphylaxis",
        );
    });

    it("sends the other status as it is now, not as it was", async () => {
        const user = await open(128, "health");
        await user.click(button(/^Edit mobility/i));
        const form = await dialog("Update Mobility Status");
        patientNow(128).health.status.cognitionStatus = "Fully oriented";
        await choose(user, "Mobility Status", "Independent");
        await user.type(form.getByLabelText("Reason for Update"), "Recovered");
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        await gone("dialog");
        expect(patientNow(128).health.status).toMatchObject({
            mobilityStatus: "Independent",
            cognitionStatus: "Fully oriented",
        });
    });
});

describe("Reasons for removal (AC-20)", () => {
    it("asks for one when no known conditions replaces the list", async () => {
        const { health } = patientNow(128);
        health.conditions = health.conditions.slice(0, 1);
        const user = await open(128, "health");
        await user.click(button("Edit Hypertension"));
        const form = await dialog("Update Medical Conditions");
        await user.click(
            form.getByRole("checkbox", { name: "No known medical conditions" }),
        );
        const save = () => form.getByRole("button", { name: "Save Changes" });
        await user.type(form.getByLabelText("Reason for Removal"), "   ");
        expect(save()).toHaveAttribute("aria-disabled", "true");
        await user.type(form.getByLabelText("Reason for Removal"), "Mistake");
        await user.click(save());
        await gone("dialog");

        const { conditions, history } = patientNow(128).health;
        expect(conditions).toMatchObject([
            { name: "No known medical conditions" },
        ]);
        expect(history.map(({ note }) => note)).toContain("Mistake");
    });

    it("never offers no known conditions beside one the patient reported", async () => {
        const user = await open(128, "health"); // They reported hip recovery.
        await user.click(button("Edit Hypertension"));
        const form = await dialog("Update Medical Conditions");
        expect(form.getByRole("checkbox", { name: "Stroke" })).toBeVisible();
        expect(
            form.queryByRole("checkbox", {
                name: "No known medical conditions",
            }),
        ).not.toBeInTheDocument();
    });

    it("can still remove no known conditions saved beside one the patient reported", async () => {
        const { health } = patientNow(128);
        health.conditions[0].name = "No known medical conditions";
        const user = await open(128, "health");
        await user.click(button("Edit No known medical conditions"));
        const form = await dialog("Update Medical Conditions");
        await user.click(form.getByRole("checkbox", { name: "Stroke" }));
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        await gone("dialog");
        expect(
            patientNow(128).health.conditions.map(({ name }) => name),
        ).toEqual(["Post-operative hip recovery", "Stroke"]);
    });

    it("does not ask when a condition replaces no known conditions", async () => {
        const { health } = patientNow(128);
        health.conditions = [
            { ...health.conditions[0], name: "No known medical conditions" },
        ];
        const user = await open(128, "health");
        await user.click(button("Add diagnosis"));
        const form = await dialog("Add New Conditions");
        await user.click(form.getByRole("checkbox", { name: "Asthma" }));
        expect(
            form.queryByLabelText("Reason for Removal"),
        ).not.toBeInTheDocument();
        await user.click(form.getByRole("button", { name: "Save Conditions" }));
        await gone("dialog");

        expect(patientNow(128).health.conditions).toMatchObject([
            { name: "Asthma" },
        ]);
        expect(
            health.history.find(h => h.event === "RECORD_REMOVED")?.note,
        ).toBe("Replaced by a recorded condition");
    });

    it("keeps the record and the reason when the removal fails", async () => {
        const user = await open(128, "health");
        server.use(
            http.post(
                apiUrl(
                    "/api/v1/admin/tenant/patients/:id/health-profile/allergies/:recordId/remove",
                ),
                () => apiError(500, "INTERNAL", "Later."),
            ),
        );
        await user.click(button("Remove Penicillin"));
        const form = await dialogNamed("Remove allergy?");
        const reason = form.getByLabelText("Reason for Removal");
        await user.type(reason, "Tested negative");
        await user.click(form.getByRole("button", { name: "Remove" }));
        await waitFor(() => expect(failure).toHaveBeenCalled());
        expect(reason).toHaveValue("Tested negative");
        expect(success).not.toHaveBeenCalled();
        expect(patientNow(128).health.allergies).toHaveLength(1);
    });
});

describe("Health history (AC-21)", () => {
    it("says so when nothing has changed yet", async () => {
        patientNow(128).health.history = [];
        await open(128, "health");
        expect(screen.getByText("No changes recorded yet.")).toBeVisible();
    });

    it("lists ten changes, newest first, then all of them", async () => {
        patientNow(128).health.history = Array.from({ length: 12 }, (_, i) => ({
            id: `h-${i}`,
            event: i === 11 ? "UPDATE_REVIEWED" : "RECORD_ADDED",
            note: i === 11 ? "Checked by phone" : null,
            actorName: "Ngozi Nwosu",
            at: `2026-12-${i + 10}T09:00:00Z`,
        }));
        const user = await open(128, "health");
        const items = () =>
            screen
                .getAllByRole("listitem")
                .filter(i => i.textContent?.includes("Ngozi Nwosu"));
        expect(items()).toHaveLength(10);
        expect(items()[0]).toHaveTextContent("Update reviewed");
        expect(items()[0]).toHaveTextContent("Checked by phone");
        await user.click(button("Show all 12"));
        expect(items()).toHaveLength(12);
    });
});

describe("What an action also does (AC-19)", () => {
    it("says that withdrawing device consent unlinks the devices", async () => {
        const user = await open(119, "consents");
        const [, , device] = screen.getAllByRole("button", {
            name: /withdraw/i,
        });
        await user.click(device);
        expect(
            (await dialogNamed("Record Consent Withdrawal")).getByText(
                /also unlinks the patient's devices/,
            ),
        ).toBeVisible();
    });
});

describe("Health profile", () => {
    it("adds, updates and removes conditions (AC-6)", async () => {
        const user = await open(128, "health");
        await user.click(button("Add diagnosis"));
        const add = await dialog("Add New Conditions");
        // One already on the record cannot be added twice.
        expect(
            add.queryByRole("checkbox", { name: "Hypertension" }),
        ).not.toBeInTheDocument();
        await user.click(add.getByRole("checkbox", { name: "Asthma" }));
        await user.click(add.getByRole("button", { name: "Save Conditions" }));
        await gone("dialog");
        expect(await screen.findByText("Asthma")).toBeVisible();

        await user.click(button("Edit Asthma"));
        const edit = await dialog("Update Medical Conditions");
        expect(
            edit.getByRole("button", { name: "Save Changes" }),
        ).toHaveAttribute("aria-disabled", "true");
        await user.click(edit.getByRole("checkbox", { name: "Asthma" }));
        await user.click(edit.getByRole("checkbox", { name: "Stroke" }));
        // Unticking one removes it, so it needs a reason (AC-20).
        expect(
            edit.getByRole("button", { name: "Save Changes" }),
        ).toHaveAttribute("aria-disabled", "true");
        await user.type(
            edit.getByLabelText("Reason for Removal"),
            "Wrong diagnosis",
        );
        await user.click(edit.getByRole("button", { name: "Save Changes" }));
        await gone("dialog");
        expect(screen.queryByText("Asthma")).not.toBeInTheDocument();

        await user.click(button("Remove Stroke"));
        await removeFor(user, "Remove condition?", "Added by mistake");
        expect(
            patientNow(128)
                .health.history.filter(h => h.event === "RECORD_REMOVED")
                .map(h => h.note),
        ).toEqual(["Added by mistake", "Wrong diagnosis"]);
        expect(patientNow(128).health.conditions).toMatchObject([
            {
                name: "Hypertension",
                notes: "Blood pressure requires regular monitoring",
            },
            { name: "Post-operative hip recovery" },
        ]);
    }, 15_000);

    it("adds a medication and an allergy (AC-6)", async () => {
        const user = await open(128, "health");
        await user.click(button("Add medication"));
        const dose = await dialog("Add New Medication");
        await user.type(dose.getByLabelText("Medication Name"), "Metformin");
        await user.type(dose.getByLabelText("Dosage"), "500mg");
        await choose(user, "Frequency", "Twice daily");
        await user.type(dose.getByLabelText("Scheduled Time"), "8:00, 20:00");
        await user.click(dose.getByRole("button", { name: "Save Medication" }));
        await gone("dialog");

        await user.click(button("Add allergy"));
        const allergy = await dialog("Add New Allergy");
        await user.type(allergy.getByLabelText("Allergy Name"), "Latex");
        await user.type(allergy.getByLabelText("Reaction"), "Hives");
        await choose(user, "Severity", "Low");
        await user.click(allergy.getByRole("button", { name: "Save Allergy" }));
        await gone("dialog");

        const { medications, allergies } = patientNow(128).health;
        expect(medications.at(-1)).toMatchObject({
            name: "Metformin",
            authoredBy: "CLINICIAN",
            doseTimes: "08:00, 20:00",
        });
        expect(allergies.at(-1)).toMatchObject({
            name: "Latex",
            severity: "MILD",
        });
    }, 15_000);

    it("updates the mobility level and its note (AC-6)", async () => {
        const user = await open(128, "health");
        await user.click(button(/^Edit mobility/i));
        const form = await dialog("Update Mobility Status");
        await choose(user, "Mobility Status", "Independent");
        await user.type(form.getByLabelText("Reason for Update"), "Recovered");
        await user.click(form.getByRole("button", { name: "Save Changes" }));
        await gone("dialog");
        expect(patientNow(128).health.status).toMatchObject({
            mobilityStatus: "Independent",
            cognitionStatus: "Occasionally disoriented",
            reason: "Recovered",
        });
    });

    it("removes a device after a confirmation (AC-6)", async () => {
        const user = await open(128, "health");
        await user.click(button("Remove Glucose meter"));
        const remove = await dialog("Remove biometric device?");
        await user.click(remove.getByRole("button", { name: "Remove" }));
        await gone("alertdialog");
        expect(
            patientNow(128).devices.map(({ deviceRef, status }) => [
                deviceRef,
                status,
            ]),
        ).toEqual([
            ["BP-0241-128", "ACTIVE"],
            ["GL-002-128", "UNPAIRED"],
        ]);
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: "Remove Glucose meter" }),
            ).not.toBeInTheDocument(),
        );
    });

    it("links a device, and keeps the dialog open when it is in use (AC-6)", async () => {
        const user = await open(128, "health");
        await user.click(button(/^Link device/i));
        const form = await dialog("Link device");
        await choose(user, "Device Type", "Thermometer");
        const ref = form.getByLabelText("Device ID");
        await user.type(ref, "BP-0241");
        await user.click(form.getByRole("button", { name: "Link Device" }));
        // The app's query client toasts a failed mutation.
        await waitFor(() =>
            expect(failure).toHaveBeenCalledWith(
                "This device is linked to another patient.",
            ),
        );
        expect(ref).toHaveValue("BP-0241");

        await user.clear(ref);
        await user.type(ref, "TH-9");
        await user.click(form.getByRole("button", { name: "Link Device" }));
        await gone("dialog");
        expect(patientNow(128).devices.at(-1)).toMatchObject({
            deviceType: "THERMOMETER",
            deviceRef: "TH-9",
            inactivityHours: 24,
        });
    }, 15_000);

    it("gives focus back when a dialog is dismissed (AC-6)", async () => {
        const user = await open(128, "health");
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
        ["Keep clinical information", "SEVERE"],
        ["Use patient information after verification", "MILD"],
    ])("settles the conflict with: %s (AC-7)", async (decision, severity) => {
        const user = await open(119, "health");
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
        const { pendingUpdates, allergies } = patientNow(119).health;
        expect(pendingUpdates).toEqual([]);
        expect(allergies[0].severity).toBe(severity);
        expect(
            screen.queryByText("1 patient update needs review"),
        ).not.toBeInTheDocument();
    });
});

describe("Care request", () => {
    // No endpoint yet, so no page shows it; the tab is tested on its own.
    const openRequest = (n: number, email?: string) =>
        renderPatients(<CareRequestTab patient={patientNow(n).detail} />, {
            email,
        });

    it("is never one of the tabs until it has an endpoint (AC-16)", async () => {
        await open(119, "care-request");
        expect(
            screen.queryByRole("tab", { name: "Care request" }),
        ).not.toBeInTheDocument();
        expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute(
            "aria-selected",
            "true",
        );
    });

    it.each([
        [124, "You can now proceed with creating"],
        [127, "once the assessment is complete"],
    ])("approves the request of patient %i (AC-16)", async (n, text) => {
        const user = await openRequest(n);
        expect(await a11yProblems()).toEqual([]);
        await user.click(button("Approve"));
        await waitFor(() =>
            expect(success).toHaveBeenCalledWith(
                "Care request approved",
                expect.stringContaining(text),
            ),
        );
        expect(screen.getByText("Approved by")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Decline" }),
        ).not.toBeInTheDocument();
    });

    it("declines with a reason (AC-16)", async () => {
        const user = await openRequest(127);
        await user.click(button("Decline"));
        const form = await dialog("Decline Care Request");
        const send = () =>
            form.getByRole("button", { name: "Decline Request" });
        expect(send()).toHaveAttribute("aria-disabled", "true");
        await user.type(form.getByLabelText("Reason for Declining"), "Too far");
        await user.click(send());
        await gone("dialog");
        expect(screen.getByText("Too far")).toBeVisible();
        expect(success).toHaveBeenCalledWith(
            "Care request declined",
            expect.any(String),
        );
    });

    it("leaves the request waiting when the decline is cancelled (AC-16)", async () => {
        const user = await openRequest(127);
        await user.click(button("Decline"));
        const form = await dialog("Decline Care Request");
        await user.type(form.getByLabelText("Reason for Declining"), "Too far");
        await user.click(form.getByRole("button", { name: "Cancel" }));
        await gone("dialog");
        expect(button("Approve")).toBeVisible();
        expect(success).not.toHaveBeenCalled();
    });

    it("shows a read only user no decision (AC-12)", async () => {
        await openRequest(127, READ_ONLY);
        expect(screen.getByText("Preferred schedule")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: /^(Approve|Decline)$/ }),
        ).not.toBeInTheDocument();
    });
});

describe("Visit history and eMAR", () => {
    it("narrows visits to the missed ones (AC-8)", async () => {
        const user = await open(119, "visits");
        expect(rows()).toHaveLength(4);
        await user.click(screen.getByRole("tab", { name: "Missed" }));
        await waitFor(() => expect(rows()).toHaveLength(1));
        expect(rows()[0]).toHaveTextContent("VIS-00098");
    });

    it("lists six doses to a page, each with its own status (AC-8)", async () => {
        const user = await open(119, "emar");
        expect(rows()).toHaveLength(6);
        expect(rows()[1]).toHaveTextContent("5mg (Oral)");
        expect(rows()[1]).toHaveTextContent("Esther Taiwo");
        expect(rows()[1]).toHaveTextContent("Missed");
        expect(
            screen.getByRole("region", {
                name: "Electronic Medication Administration Record (eMAR)",
            }),
        ).toBeVisible();
        await user.click(button("Next"));
        await waitFor(() => expect(rows()).toHaveLength(1));
        expect(rows()[0]).toHaveTextContent("Simvastatin");
    });
});

describe("Family members", () => {
    it("invites a person, then revokes their access (AC-9)", async () => {
        const user = await open(119, "family");
        await user.click(button("Add family member"));
        const add = await dialog("Add Family Member");
        await user.type(add.getByLabelText("Full Name"), "Jacob Okonkwo");
        await user.type(add.getByLabelText("Email Address"), "jac@example.com");
        await choose(user, "Relationship to Patient", "Brother");
        await user.click(add.getByRole("button", { name: "Send Invitation" }));
        await gone("dialog");
        expect(
            await screen.findByRole("row", { name: /Jacob/ }),
        ).toHaveTextContent("Pending");
        // Two people is the most a patient can have.
        expect(button("Add family member")).toHaveAttribute(
            "aria-disabled",
            "true",
        );

        await user.click(button("Revoke access for Jacob Okonkwo"));
        const revoke = await dialog("Revoke family member access?");
        await user.click(revoke.getByRole("button", { name: "Revoke Access" }));
        await gone("alertdialog");
        await waitFor(() =>
            expect(
                screen.queryByRole("row", { name: /Jacob/ }),
            ).not.toBeInTheDocument(),
        );
    }, 15_000);

    it("refuses an email that already has access, in any case (AC-9)", async () => {
        const user = await open(119, "family");
        await user.click(button("Add family member"));
        const add = await dialog("Add Family Member");
        await user.type(add.getByLabelText("Full Name"), "Sarah");
        await user.type(
            add.getByLabelText("Email Address"),
            "Sarah.Okonkwo@example.com",
        );
        await choose(user, "Relationship to Patient", "Spouse");
        await user.click(add.getByRole("button", { name: "Send Invitation" }));
        expect(
            await add.findByText(
                "This person already has access or an invitation",
            ),
        ).toBeVisible();
        expect(patientNow(119).family).toHaveLength(1);
    });
});

describe("Consents", () => {
    it("records a withdrawal with its reason and keeps the history (AC-10)", async () => {
        const user = await open(119, "consents");
        await user.click(button("Record withdrawal of Care Consent"));
        const form = await dialog("Record Consent Withdrawal");
        const confirm = form.getByRole("button", {
            name: "Confirm Withdrawal",
        });
        expect(confirm).toHaveAttribute("aria-disabled", "true");
        expect(form.getByLabelText("Requested By")).toHaveValue("Uche Okonkwo");
        await choose(user, "Method", "In-person");
        await user.type(
            form.getByLabelText("Withdrawal Reason / Notes"),
            "Asked to stop",
        );
        await user.click(
            form.getByRole("button", { name: "Confirm Withdrawal" }),
        );
        await gone("dialog");

        const { consentHistory } = patientNow(119);
        expect(consentHistory).toHaveLength(4);
        expect(consentHistory[0]).toMatchObject({
            code: "CARE",
            event: "WITHDRAWN",
            method: "IN_PERSON",
            requestedBy: "Uche Okonkwo",
            relationship: "Self",
            reason: "Asked to stop",
        });
        await waitFor(() =>
            expect(
                screen.queryByRole("button", {
                    name: "Record withdrawal of Care Consent",
                }),
            ).not.toBeInTheDocument(),
        );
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

    const start = async (n: number) => {
        const user = await open(n);
        await user.click(button("More actions"));
        await user.click(
            await screen.findByRole("menuitem", { name: "Discharge patient" }),
        );
        return user;
    };

    it("takes the details, then a confirmation, then locks the record (AC-11)", async () => {
        const user = await start(119);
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
        expect(patientNow(119).detail.careStatus).toBe("CARE_ACTIVE");
        // What else it does (AC-19).
        expect(
            confirm.getByText(
                /cancels their upcoming visits, ends their care plan and medications, and removes family app access\. It cannot be undone/,
            ),
        ).toBeVisible();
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
        expect(patientNow(119).detail).toMatchObject({
            careStatus: "INACTIVE_CARE",
            dischargeReason: "CARE_NO_LONGER_REQUIRED",
            dischargeDate: "2026-12-10",
            dischargeSummary: "Recovered",
        });
        expect(await screen.findByText("Discharge details")).toBeVisible();
        expect(
            screen.queryByRole("link", { name: "Edit" }),
        ).not.toBeInTheDocument();
    }, 15_000);

    it("stops when the API says a visit is in progress (AC-11)", async () => {
        patientNow(127).visits = [
            { ...patientNow(119).visits[0], status: "IN_PROGRESS" },
        ];
        const user = await start(127);
        const form = await dialog("Discharge Patient");
        await choose(user, "Discharge Reason", "Other");
        await user.click(form.getByLabelText("Discharge Date"));
        await user.click(
            await screen.findByRole("button", { name: /10 December 2026/ }),
        );
        await user.type(form.getByLabelText("Discharge Summary Note"), "Moved");
        await user.click(
            form.getByRole("button", { name: "Discharge Patient" }),
        );
        const confirm = await dialog("Confirm patient discharge");
        await user.click(
            confirm.getByRole("button", { name: "Yes, Discharge Patient" }),
        );

        const blocked = within(
            (await screen.findByText("Active Visit Detected")).closest(
                "[role]",
            ) as HTMLElement,
        );
        expect(
            blocked.getByRole("link", { name: "View Visits" }),
        ).toHaveAttribute("href", "/visits");
        expect(patientNow(127).detail.careStatus).toBe("AWAITING_ASSESSMENT");
    }, 15_000);
});
