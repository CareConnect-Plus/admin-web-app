import { http, HttpResponse } from "msw/http";

import {
    PICKER_KINDS,
    type PickerKind,
    type PickerOption,
} from "@/features/pickers/types";
import { apiUrl } from "@/lib/api/url";
import { mockCaller } from "@/mocks/caller";
import { MOCK_STAFF_TYPES } from "@/mocks/fixtures/finance";
import { MOCK_CARERS, MOCK_SUPERVISORS } from "@/mocks/fixtures/patients";
import { apiError, mockLatency } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/* The mock `pickers` group: names for dropdowns. Any tenant admin may ask. */

// STUB: the kinds no screen uses yet are empty.
const options = (kind: PickerKind): PickerOption[] => {
    if (kind === "carers") return MOCK_CARERS;
    if (kind === "supervisors") return MOCK_SUPERVISORS;
    if (kind === "patients")
        return getMockStore().patients.map(({ detail }) => ({
            id: detail.id,
            name: detail.fullName ?? "",
            detail: detail.patientCode,
        }));
    if (kind === "staff-types") return MOCK_STAFF_TYPES;
    if (kind === "pay-bands")
        return getMockStore()
            .finance.payBands.filter(
                ({ payBand }) => payBand.status === "ACTIVE",
            )
            .map(({ payBand }) => ({
                id: payBand.id,
                name: payBand.name,
                detail: null,
            }));
    return [];
};

export const pickersHandlers = [
    http.get(
        apiUrl("/api/v1/admin/tenant/options/:kind"),
        async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, "TENANT");
            if (auth.error) return auth.error;
            const kind = PICKER_KINDS.find(name => name === params.kind);
            if (!kind) return apiError(404, "NOT_FOUND", "Unknown list."); // ASSUMED: error code
            return HttpResponse.json(options(kind));
        },
    ),
];
