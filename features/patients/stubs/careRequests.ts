import * as React from "react";

import type { CareRequest } from "@/features/patients/types";

/*
 * STUB: care requests have no endpoint yet, so no page shows this tab
 * (spec 0031, decided 2027-01-01). Replace this file when the API has one.
 */

export const CARE_REQUEST_STUB: CareRequest = {
    status: "PENDING",
    careType: "Personal care",
    needs: [
        "Dressing / Undressing",
        "Meal assistance",
        "Physiotherapy exercises",
        "Cognitive support",
    ],
    frequency: "DAILY",
    days: [],
    startTime: "08:00",
    endTime: "10:00",
    submittedAt: "2026-12-10T08:15:00Z",
    submittedBy: "Oluwole Adeyemi (Self)",
    decidedAt: null,
    decidedBy: null,
    reason: null,
}; // STUB:

/** STUB: one request held by the tab that shows it. */
export function useCareRequestStub() {
    const [request, setRequest] = React.useState(CARE_REQUEST_STUB);
    return {
        request,
        decide: async (decision: Partial<CareRequest>) =>
            setRequest(current => ({ ...current, ...decision })),
    };
}
