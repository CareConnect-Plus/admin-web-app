import { http, HttpResponse } from "msw/http";

import {
    PICKER_KINDS,
    type PickerKind,
    type PickerOption,
} from "@/features/pickers/types";
import { apiUrl } from "@/lib/api/url";
import { mockCaller } from "@/mocks/caller";
import { MOCK_AGENTS } from "@/mocks/fixtures/support";
import { apiError, mockLatency } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/* The mock `pickers` group: names for dropdowns. Any tenant admin may ask. */

/** Active staff with this role. */
const active = (role: "CARER" | "SUPERVISOR", detail: string) =>
    getMockStore()
        .staff.people.map(person => person.detail.staff)
        .filter(staff => staff.role === role && staff.status === "ACTIVE")
        .map(({ id, fullName }) => ({ id, name: fullName ?? "", detail }));

const options = (kind: PickerKind): PickerOption[] => {
    if (kind === "carers") return active("CARER", "Carer");
    if (kind === "supervisors") return active("SUPERVISOR", "Supervisor");
    if (kind === "patients")
        return getMockStore().patients.map(({ detail }) => ({
            id: detail.id,
            name: detail.fullName ?? "",
            detail: detail.patientCode,
        }));
    if (kind === "admins") return MOCK_AGENTS;
    if (kind === "staff-types")
        return getMockStore()
            .staff.types.filter(({ type }) => type.status === "ACTIVE")
            .map(({ type }) => ({
                id: type.id,
                name: type.name,
                detail: null,
            }));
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
