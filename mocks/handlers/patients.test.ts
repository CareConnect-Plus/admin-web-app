import { describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import { patientsApi } from "@/features/patients/api/patientsApi";
import { pickersApi } from "@/features/pickers/api/pickersApi";
import { setSession } from "@/lib/api/session";
import { mockPatientId } from "@/mocks/fixtures/patients";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0031 AC-1, AC-11, AC-12, and the rules the screens rely on

const signIn = async (email = "anyone@careconnect.test") =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );
const PAGE = { page: 0, size: 5 };
const device = {
    deviceType: "THERMOMETER",
    deviceRef: "TH-1",
    inactivityHours: 24,
} as const;

describe("the mock patients group", () => {
    it("refuses a platform admin and a read only admin's changes", async () => {
        await signIn("platform@careconnect.test");
        await expect(patientsApi.list(PAGE)).rejects.toMatchObject({
            status: 403,
        });
        await signIn("readonly@careconnect.test");
        expect((await patientsApi.list(PAGE)).totalItems).toBe(8);
        await expect(
            patientsApi.linkDevice(mockPatientId(119), device),
        ).rejects.toMatchObject({ status: 403 });
    });

    it("refuses any change to a discharged patient", async () => {
        await signIn();
        await expect(
            patientsApi.linkDevice(mockPatientId(126), device),
        ).rejects.toMatchObject({ code: "PATIENT_DISCHARGED" });
    });

    it("keeps one draft, and never changes an approved plan", async () => {
        await signIn();
        const id = mockPatientId(119);
        const [draft, approved] = await patientsApi.carePlans(id);
        const { plan } = await patientsApi.carePlan(id, draft.id);
        await expect(
            patientsApi.createCarePlan(id, plan),
        ).rejects.toMatchObject({ code: "DRAFT_EXISTS" });
        await expect(
            patientsApi.updateCarePlan(id, approved.id, plan),
        ).rejects.toMatchObject({ code: "NOT_A_DRAFT" });
    });

    it("wants dose times and a reason for a medication change", async () => {
        await signIn();
        const id = mockPatientId(119);
        const dose = {
            name: "Aspirin",
            dosage: "75mg",
            frequency: "Once daily",
        };
        await expect(
            patientsApi.addHealthRecord(id, "medications", dose),
        ).rejects.toMatchObject({ code: "TIMES_REQUIRED" });
        const { medications } = await patientsApi.health(id);
        await expect(
            patientsApi.updateHealthRecord(
                id,
                "medications",
                medications[0].id,
                {
                    ...dose,
                    times: ["08:00"],
                },
            ),
        ).rejects.toMatchObject({ status: 400 });
    });

    it("lists supervisors for the dropdowns", async () => {
        await signIn();
        expect((await pickersApi.options("supervisors"))[0].name).toBe(
            "Kemi Olusanya",
        );
    });
});
