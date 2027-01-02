import { HttpResponse } from "msw/http";

import {
    PAYOUT_FREQUENCIES,
    type PayoutFrequency,
    type StaffCreated,
    type StaffDetail,
    type StaffInput,
    type StaffRow,
    type StaffStatus,
    type StaffStatusInput,
    type StaffSummary,
    type StaffType,
    type StaffTypeInput,
    type StaffTypeSummary,
} from "@/features/staff/types";
import { mockActivity, mockDay } from "@/mocks/fixtures/clinical";
import {
    mockPerson,
    type MockPerson,
    type MockStaffType,
} from "@/mocks/fixtures/staff";
import { apiError, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";
import {
    fits,
    found,
    inRange,
    invalid,
    notFound,
    pageOf,
    tenantGroup,
} from "@/mocks/tenantGroup";

/*
 * The mock `staff` group (spec 0012), backed by the mock store. Every line
 * here fakes a backend rule (`STUB:`). The statuses of the named codes, and
 * all message text, are `ASSUMED:`.
 */

// ASSUMED: the permission each endpoint checks.
const on = tenantGroup("/api/v1/admin/tenant/staff", "CARE_STAFF");

const INVITE_DAYS = 7;
const now = () => new Date().toISOString();
const inDays = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString();
const staff = () => getMockStore().staff;
const findPerson = (id: string) =>
    staff().people.find(({ detail }) => detail.staff.id === id);
const findType = (id: string | null | undefined) =>
    staff().types.find(({ type }) => type.id === id);
const payBands = () =>
    getMockStore().finance.payBands.map(({ payBand }) => payBand);

// --- Staff ---

/** The row with today's names, so a renamed type shows everywhere. */
function toRow({ detail }: MockPerson): StaffRow {
    const row = detail.staff;
    const band = payBands().find(({ id }) => id === row.payBandId);
    return {
        ...row,
        staffTypeName: findType(row.staffTypeId)?.type.name ?? null,
        payBandName: band?.name ?? null,
        hourlyRate: band?.hourlyRate ?? null,
    };
}
function toDetail(person: MockPerson): StaffDetail {
    const { detail } = person;
    const stopped =
        detail.staff.status === "SUSPENDED" ||
        detail.staff.status === "DEACTIVATED";
    return {
        ...detail,
        staff: toRow(person),
        supervisorName:
            findPerson(detail.supervisorId ?? "")?.detail.staff.fullName ??
            null,
        visitsToReassign: stopped ? visitsOf(person, "UPCOMING") : 0,
    };
}
const visitsOf = ({ detail }: MockPerson, status: string) =>
    getMockStore().visits.filter(
        visit =>
            visit.detail.carer?.id === detail.staff.id &&
            visit.detail.status === status,
    ).length;

/** The first thing wrong with a form, or null. */
function refuse(input: Partial<StaffInput>, self?: MockPerson) {
    const saved = self?.detail;
    if (!input.fullName?.trim()) return invalid("Enter a name.");
    if (!input.email?.trim()) return invalid("Enter an email.");
    if (!input.startDate) return invalid("Enter a start date.");
    if (saved && input.email !== saved.staff.email)
        return apiError(409, "EMAIL_LOCKED", "The email cannot change.");
    if (saved && input.role !== saved.staff.role)
        return apiError(409, "ROLE_LOCKED", "The role cannot change.");
    const taken = staff().people.some(
        person =>
            person !== self &&
            person.detail.staff.email?.toLowerCase() ===
                input.email?.toLowerCase(),
    );
    if (taken)
        return apiError(409, "EMAIL_IN_USE", "This email is already in use.");

    const type = findType(input.staffTypeId);
    const sameType = input.staffTypeId === saved?.staff.staffTypeId;
    if (!type || (type.type.status === "ARCHIVED" && !sameType))
        return apiError(404, "STAFF_TYPE_NOT_FOUND", "Unknown staff type.");
    const sameBand = sameType && input.payBandId === saved?.staff.payBandId;
    const band = payBands().find(({ id }) => id === input.payBandId);
    if (!band || (band.status === "ARCHIVED" && !sameBand))
        return apiError(404, "PAY_BAND_NOT_FOUND", "Unknown pay band.");
    if (!sameBand && !band.staffTypes.some(({ id }) => id === type.type.id))
        return apiError(
            409,
            "PAY_BAND_NOT_ALLOWED",
            "This pay band is not linked to the staff type.",
        );
    if (
        input.supervisorId &&
        input.supervisorId !== saved?.supervisorId &&
        !staff().people.some(
            ({ detail }) =>
                detail.staff.id === input.supervisorId &&
                detail.staff.role === "SUPERVISOR" &&
                detail.staff.status === "ACTIVE",
        )
    )
        return apiError(404, "SUPERVISOR_NOT_FOUND", "Unknown supervisor.");
    return null;
}

const created = (person: MockPerson): StaffCreated => ({
    staff: toDetail(person),
    emailSent: true,
    inviteExpiresAt: person.detail.inviteExpiresAt,
    devInviteLink: "https://example.com/dev-invite",
});

/** Suspends or deactivates, today or later. */
const stop = (action: "suspend" | "deactivate", status: StaffStatus) =>
    on("post", `/:id/${action}`, async ({ id, request, caller }) => {
        const input = await readJson<StaffStatusInput>(request);
        const person = findPerson(id);
        if (!person) return notFound();
        if (!input.reason?.trim()) return invalid("Choose a reason.");
        const effectiveOn = input.effectiveOn ?? mockDay(0);
        if (effectiveOn < mockDay(0))
            return invalid("Choose today or a later date.");
        const { detail } = person;
        const from = detail.staff.status;
        const allowed =
            from === "ACTIVE" ||
            from === "PENDING_VERIFICATION" ||
            (from === "SUSPENDED" && status === "DEACTIVATED");
        if (!allowed)
            return apiError(
                409,
                "INVALID_STATUS", // ASSUMED: error code
                "This cannot be done from their current status.",
            );
        if (visitsOf(person, "ACTIVE") > 0)
            return apiError(409, "ACTIVE_VISIT", "They are on a visit.");
        const scheduled = effectiveOn > mockDay(0);
        if (!scheduled) {
            if (from !== "SUSPENDED") person.before = from;
            detail.staff.status = status;
        }
        detail.statusChange = {
            status: status as "SUSPENDED" | "DEACTIVATED",
            reason: input.reason,
            details: input.details ?? null,
            effectiveOn,
            scheduled,
        };
        person.history.unshift(
            mockActivity(
                `STAFF_${status}${scheduled ? "_SCHEDULED" : ""}`,
                caller.fullName,
                now(),
                input.reason,
            ),
        );
        return toDetail(person);
    });

const staffRoutes = [
    on("get", "", ({ query }) =>
        pageOf(
            query,
            staff()
                .people.map(toRow)
                .filter(
                    row =>
                        fits(query, "role", row.role) &&
                        fits(query, "status", row.status) &&
                        fits(query, "staffTypeId", row.staffTypeId) &&
                        fits(query, "payBandId", row.payBandId) &&
                        inRange(query, row.addedAt) &&
                        found(query, row.fullName, row.email),
                ),
        ),
    ),
    on("get", "/summary", (): StaffSummary => {
        const { people } = staff();
        const count = (status: StaffStatus) =>
            people.filter(({ detail }) => detail.staff.status === status)
                .length;
        return {
            total: people.length,
            active: count("ACTIVE"),
            pendingVerification: count("PENDING_VERIFICATION"),
            invited: count("INVITED"),
            suspended: count("SUSPENDED"),
            deactivated: count("DEACTIVATED"),
        };
    }),
    on("post", "", async ({ request, caller }) => {
        const input = await readJson<StaffInput>(request);
        const refusal = refuse(input);
        if (refusal) return refusal;
        const person = mockPerson(
            {
                id: crypto.randomUUID(),
                fullName: input.fullName ?? null,
                email: input.email ?? null,
                avatarUrl: null,
                role: input.role ?? null,
                staffTypeId: input.staffTypeId ?? null,
                staffTypeName: null,
                payBandId: input.payBandId ?? null,
                payBandName: null,
                hourlyRate: null,
                addedAt: now(),
                status: "INVITED",
            },
            {
                supervisorId: input.supervisorId ?? null,
                startDate: input.startDate ?? null,
                inviteExpiresAt: inDays(INVITE_DAYS),
            },
            caller.fullName,
        );
        staff().people.unshift(person);
        return HttpResponse.json(created(person), { status: 201 });
    }),
    on("get", "/:id", ({ id }) => {
        const person = findPerson(id);
        return person ? toDetail(person) : notFound();
    }),
    on("put", "/:id", async ({ id, request, caller }) => {
        const input = await readJson<StaffInput>(request);
        const person = findPerson(id);
        if (!person) return notFound();
        const refusal = refuse(input, person);
        if (refusal) return refusal;
        const { detail } = person;
        detail.staff.fullName = input.fullName ?? null;
        detail.staff.staffTypeId = input.staffTypeId ?? null;
        detail.staff.payBandId = input.payBandId ?? null;
        detail.startDate = input.startDate ?? null;
        detail.supervisorId = input.supervisorId ?? null;
        person.history.unshift(mockActivity("STAFF_UPDATED", caller.fullName));
        return toDetail(person);
    }),
    stop("suspend", "SUSPENDED"),
    stop("deactivate", "DEACTIVATED"),
    on("post", "/:id/reactivate", ({ id, caller }) => {
        const person = findPerson(id);
        if (!person) return notFound();
        const { detail } = person;
        const lifted = detail.staff.status === "SUSPENDED";
        if (!lifted && !detail.statusChange?.scheduled)
            return apiError(
                409,
                "INVALID_STATUS", // ASSUMED: error code
                "There is nothing to lift or cancel.",
            );
        if (lifted) detail.staff.status = person.before;
        detail.statusChange = null;
        person.history.unshift(
            mockActivity(
                lifted ? "STAFF_REINSTATED" : "SCHEDULED_CHANGE_CANCELLED",
                caller.fullName,
            ),
        );
        return toDetail(person);
    }),
    on("post", "/:id/invitation/resend", ({ id, caller }) => {
        const person = findPerson(id);
        if (person?.detail.staff.status !== "INVITED") return notFound();
        person.detail.inviteExpiresAt = inDays(INVITE_DAYS);
        person.history.unshift(
            mockActivity("INVITATION_RESENT", caller.fullName),
        );
        return created(person);
    }),
    on("delete", "/:id/invitation", ({ id }) => {
        const person = findPerson(id);
        if (person?.detail.staff.status !== "INVITED") return notFound();
        staff().people = staff().people.filter(other => other !== person);
        return new HttpResponse(null, { status: 204 });
    }),
    on(
        "get",
        "/:id/activity",
        ({ id }) => findPerson(id)?.history ?? notFound(),
    ),
    on(
        "get",
        "/:id/competencies",
        ({ id }) => findPerson(id)?.competencies ?? notFound(),
    ),
    on(
        "get",
        "/:id/certificates",
        ({ id }) => findPerson(id)?.certificates ?? notFound(),
    ),
    on("get", "/:id/wallet", ({ id }) => {
        const person = findPerson(id);
        return person?.detail.staff.role === "CARER"
            ? person.wallet
            : notFound();
    }),
    on("put", "/:id/payout-schedule", async ({ id, request, caller }) => {
        const { frequency } = await readJson<{ frequency: PayoutFrequency }>(
            request,
        );
        const person = findPerson(id);
        if (!person) return notFound();
        if (!person.wallet.bank)
            return apiError(
                409,
                "NO_BANK_ACCOUNT",
                "There is no bank account yet.",
            );
        if (!frequency || !PAYOUT_FREQUENCIES.includes(frequency))
            return invalid("Choose a frequency.");
        person.wallet.bank.payoutFrequency = frequency;
        person.history.unshift(
            mockActivity("PAYOUT_SCHEDULE_CHANGED", caller.fullName),
        );
        return person.wallet;
    }),
];

// --- Staff types ---

const toType = ({ type }: MockStaffType): StaffType => ({
    ...type,
    carersAssigned: staff().people.filter(
        ({ detail }) =>
            detail.staff.staffTypeId === type.id &&
            detail.staff.role === "CARER",
    ).length,
    payBands: payBands()
        .filter(band => band.staffTypes.some(({ id }) => id === type.id))
        .map(({ id, name, hourlyRate }) => ({ id, name, hourlyRate })),
});
/** Links these bands, and only these, to the type. */
function linkBands({ id, name }: MockStaffType["type"], ids: string[]) {
    for (const band of payBands()) {
        band.staffTypes = band.staffTypes.filter(type => type.id !== id);
        if (ids.includes(band.id)) band.staffTypes.push({ id, name });
    }
}
const nameTaken = (name: string | undefined, except?: string) =>
    staff().types.some(
        ({ type }) =>
            type.id !== except &&
            type.name.toLowerCase() === name?.trim().toLowerCase(),
    );
const nameInUse = () =>
    apiError(409, "NAME_IN_USE", "Another staff type has this name.");

const typeRoutes = [
    on("get", "/types", ({ query }) =>
        pageOf(
            query,
            staff()
                .types.map(toType)
                .filter(
                    type =>
                        fits(query, "status", type.status) &&
                        found(query, type.name, type.description),
                ),
        ),
    ),
    on("get", "/types/summary", (): StaffTypeSummary => {
        const types = staff().types.map(toType);
        return {
            total: types.length,
            active: types.filter(({ status }) => status === "ACTIVE").length,
            carersAssigned: types.reduce(
                (sum, type) => sum + type.carersAssigned,
                0,
            ),
        };
    }),
    on(
        "post",
        "/types",
        async ({ request, caller }) => {
            const input = await readJson<StaffTypeInput>(request);
            if (!input.name?.trim()) return invalid("Enter a name.");
            if (nameTaken(input.name)) return nameInUse();
            const added: MockStaffType = {
                type: {
                    id: crypto.randomUUID(),
                    name: input.name.trim(),
                    description: input.description ?? null,
                    competencies: input.competencies ?? [],
                    status: "ACTIVE",
                    createdByName: caller.fullName,
                    createdAt: now(),
                    updatedAt: null,
                },
                history: [mockActivity("STAFF_TYPE_CREATED", caller.fullName)],
            };
            staff().types.unshift(added);
            linkBands(added.type, input.payBandIds ?? []);
            return HttpResponse.json(toType(added), { status: 201 });
        },
        "configure",
    ),
    on("get", "/types/:id", ({ id }) => {
        const type = findType(id);
        return type ? toType(type) : notFound();
    }),
    on(
        "put",
        "/types/:id",
        async ({ id, request, caller }) => {
            const input = await readJson<StaffTypeInput>(request);
            const found = findType(id);
            if (!found) return notFound();
            if (!input.name?.trim()) return invalid("Enter a name.");
            if (nameTaken(input.name, id)) return nameInUse();
            Object.assign(found.type, {
                name: input.name.trim(),
                description: input.description ?? null,
                competencies: input.competencies ?? [],
                updatedAt: now(),
            });
            linkBands(found.type, input.payBandIds ?? []);
            found.history.unshift(
                mockActivity("STAFF_TYPE_UPDATED", caller.fullName),
            );
            return toType(found);
        },
        "configure",
    ),
    on(
        "post",
        "/types/:id/archive",
        ({ id, caller }) => {
            const found = findType(id);
            if (!found) return notFound();
            found.type.status = "ARCHIVED";
            found.history.unshift(
                mockActivity("STAFF_TYPE_ARCHIVED", caller.fullName),
            );
            return toType(found);
        },
        "configure",
    ),
    on(
        "get",
        "/types/:id/activity",
        ({ id }) => findType(id)?.history ?? notFound(),
    ),
];

// The fixed `/types` paths come before `/:id`, which would also match them.
export const staffHandlers = [...typeRoutes, ...staffRoutes];
