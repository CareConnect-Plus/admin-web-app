import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import {
    registerPatient,
    retryAnswers,
} from "@/features/patients/api/registerPatient";
import type { IntakeHealth, PatientInput } from "@/features/patients/types";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { server } from "@/mocks/node";
import { apiError } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";
import { createMockToken } from "@/mocks/tokens";

// covers: spec 0031 AC-15, AC-23

const HEALTH = "/api/v1/admin/tenant/patients/:id/health-profile";
const ADA: PatientInput = {
    firstName: "Ada",
    lastName: "Obi",
    dateOfBirth: "1950-01-01",
    gender: "FEMALE",
    email: "ada@example.com",
    emergencyContactName: "Obi J",
    emergencyContactRelationship: "Brother",
    emergencyContactPhone: "+2348012345679",
};
const dose = (time: string) => ({
    id: time,
    name: "Metformin",
    dosage: "500mg",
    frequency: "Once daily",
    times: [time],
    days: [],
});
const health = (given: Partial<IntakeHealth>): IntakeHealth => ({
    conditions: [],
    allergies: [],
    medications: [],
    ...given,
});
const labels = (answers: { label: string }[]) => answers.map(a => a.label);
/** What the mock API holds for the patient just added. */
const stored = () => getMockStore().patients[0].health;

/** Fails every save to one list. `kept` also stores it, like a timeout. */
const failSaves = (list: string, kept?: () => void) =>
    server.use(
        http.post(apiUrl(`${HEALTH}/${list}`), () => {
            kept?.();
            return apiError(500, "INTERNAL", "Later.");
        }),
    );

beforeEach(async () => {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", "anyone@careconnect.test"),
        }),
    );
});

describe("registerPatient", () => {
    it("carries on after an answer fails, and says which one", async () => {
        failSaves("conditions");
        const result = await registerPatient(
            ADA,
            health({ conditions: ["Asthma"], medications: [dose("08:00")] }),
        );
        expect(result.patient.fullName).toBe("Ada Obi");
        expect(labels(result.unsaved)).toEqual(["Asthma"]);
        expect(labels(result.saved)).toEqual(["Metformin 500mg"]);
        expect(stored().medications).toHaveLength(1);
    });

    it("sends one answer at a time", async () => {
        let running = 0;
        let most = 0;
        server.use(
            http.post(apiUrl(`${HEALTH}/conditions`), async () => {
                most = Math.max(most, ++running);
                await new Promise(resolve => setTimeout(resolve, 5));
                running--;
                return HttpResponse.json(stored());
            }),
        );
        await registerPatient(
            ADA,
            health({ conditions: ["Asthma", "Stroke", "Diabetes"] }),
        );
        expect(most).toBe(1);
    });

    it("sends no health answers when the patient is refused", async () => {
        const before = getMockStore().patients.length;
        await expect(
            registerPatient(
                { ...ADA, email: "uche.okonkwo@example.com" },
                health({ conditions: ["Asthma"] }),
            ),
        ).rejects.toMatchObject({ code: "EMAIL_IN_USE" });
        expect(getMockStore().patients).toHaveLength(before);
    });
});

describe("retryAnswers", () => {
    it("skips an answer the server kept although the call failed", async () => {
        failSaves("conditions", () =>
            stored().conditions.push({
                id: "late",
                name: "ASTHMA",
                notes: null,
                diagnosedOn: null,
                authoredBy: "CLINICIAN",
                addedByName: null,
                updatedAt: null,
            }),
        );
        const result = await registerPatient(
            ADA,
            health({ conditions: ["Asthma"] }),
        );
        expect(labels(result.unsaved)).toEqual(["Asthma"]);
        server.resetHandlers();

        const retried = await retryAnswers(result.patient.id, result);
        expect(labels(retried.saved)).toEqual(["Asthma"]);
        expect(retried.unsaved).toEqual([]);
        expect(stored().conditions).toHaveLength(1);
    });

    it("still sends a second dose when only the first was saved", async () => {
        const url = apiUrl(`${HEALTH}/medications`);
        let calls = 0;
        server.use(
            http.post(url, () =>
                ++calls === 2 ? apiError(500, "INTERNAL", "Later.") : undefined,
            ),
        );
        const result = await registerPatient(
            ADA,
            health({ medications: [dose("08:00"), dose("20:00")] }),
        );
        expect(result.unsaved).toHaveLength(1);
        await retryAnswers(result.patient.id, result);
        expect(stored().medications.map(m => m.doseTimes)).toEqual([
            "08:00",
            "20:00",
        ]);
    });

    it("counts a saved answer once, so its twin is sent", async () => {
        let calls = 0;
        server.use(
            http.post(apiUrl(`${HEALTH}/medications`), () =>
                ++calls === 2 ? apiError(500, "INTERNAL", "Later.") : undefined,
            ),
        );
        const result = await registerPatient(
            ADA,
            health({ medications: [dose("08:00"), dose("08:00")] }),
        );
        await retryAnswers(result.patient.id, result);
        expect(stored().medications).toHaveLength(2);
    });

    it("sends the other twin when the server kept only one of them", async () => {
        failSaves("medications");
        const result = await registerPatient(
            ADA,
            health({ medications: [dose("08:00"), dose("08:00")] }),
        );
        server.resetHandlers();
        await result.unsaved[0].save(result.patient.id);

        const retried = await retryAnswers(result.patient.id, result);
        expect(retried.unsaved).toEqual([]);
        expect(stored().medications).toHaveLength(2);
    });

    it("sends nothing when it cannot read the profile", async () => {
        failSaves("conditions");
        const result = await registerPatient(
            ADA,
            health({ conditions: ["Asthma"] }),
        );
        server.resetHandlers();
        server.use(
            http.get(apiUrl(HEALTH), () => apiError(403, "FORBIDDEN", "No.")),
        );
        await expect(
            retryAnswers(result.patient.id, result),
        ).rejects.toMatchObject({ code: "FORBIDDEN" });
        expect(stored().conditions).toEqual([]);
    });
});
