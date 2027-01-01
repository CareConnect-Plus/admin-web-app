import { http, HttpResponse } from "msw/http";

import { takesDays, takesTimes } from "@/features/patients/doses";
import { ageOf } from "@/features/patients/patientLabels";
import {
    PATIENT_STATUSES,
    type AllergyInput,
    type AssessmentView,
    type CarePlanInput,
    type Condition,
    type ConditionInput,
    type DeviceInput,
    type DischargeInput,
    type FamilyInput,
    type HealthStatusInput,
    type MedicationInput,
    type PatientCreated,
    type PatientInput,
    type PatientRow,
    type PatientSummary,
    type ReviewInput,
    type WithdrawInput,
} from "@/features/patients/types";
import type { Page } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import { mockCaller, requirePermission, type Caller } from "@/mocks/caller";
import {
    MOCK_SUPERVISORS,
    mockPlan,
    newMockPatient,
    type MockPatient,
} from "@/mocks/fixtures/patients";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `patients` group (spec 0031): the People & Care endpoints, backed by
 * the mock store. Every line here fakes a backend rule (`STUB:`). Codes the API
 * docs do not name are marked `ASSUMED:`, and so is all message text.
 */

const PATIENTS = "/api/v1/admin/tenant/patients";
const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

/** The caller with this permission, or an error response. */
function allow(request: Request, action: "read" | "write") {
    const auth = mockCaller(request, "TENANT");
    if (auth.error) return { error: auth.error };
    const denied = requirePermission(auth.caller, `PATIENT_CARE.${action}`);
    if (denied) return { error: denied };
    return { caller: auth.caller };
}

type Context = {
    request: Request;
    params: Record<string, string>;
    patient: MockPatient;
    caller: Caller;
};
type Answer = Response | object | Promise<Response | object>;

/** One endpoint about one patient. Any write is refused once discharged. */
function onPatient(
    method: "get" | "post" | "put" | "delete",
    path: string,
    answer: (context: Context) => Answer,
) {
    return http[method](
        apiUrl(`${PATIENTS}/:patientId${path}`),
        async ({ request, params }) => {
            await mockLatency();
            const auth = allow(request, method === "get" ? "read" : "write");
            if (auth.error) return auth.error;
            const patient = getMockStore().patients.find(
                ({ detail }) => detail.id === params.patientId,
            );
            if (!patient)
                return apiError(
                    404,
                    "PATIENT_NOT_FOUND",
                    "This patient does not exist.",
                ); // ASSUMED: error code
            if (
                method !== "get" &&
                patient.detail.careStatus === "INACTIVE_CARE"
            )
                return apiError(
                    409,
                    "PATIENT_DISCHARGED",
                    "This patient was discharged, so the record is read only.",
                );
            const body = await answer({
                request,
                params: params as Record<string, string>,
                patient,
                caller: auth.caller,
            });
            return body instanceof Response ? body : HttpResponse.json(body);
        },
    );
}

function pageOf<Row>(request: Request, rows: Row[]): Page<Row> {
    const params = new URL(request.url).searchParams;
    const page = Math.max(0, Number(params.get("page")) || 0);
    const size = Math.max(1, Number(params.get("size")) || 20);
    return {
        items: rows.slice(page * size, page * size + size),
        page,
        size,
        totalItems: rows.length,
        totalPages: Math.ceil(rows.length / size),
    };
}
const withStatus = <Row extends { status: string | null }>(
    request: Request,
    rows: Row[],
) => {
    const status = new URL(request.url).searchParams.get("status");
    return status ? rows.filter(row => row.status === status) : rows;
};

const toRow = ({ detail }: MockPatient): PatientRow => ({
    id: detail.id,
    patientCode: detail.patientCode,
    fullName: detail.fullName,
    age: detail.age,
    phone: detail.phone,
    supervisorId: detail.supervisorId,
    supervisorName: detail.supervisorName,
    registeredAt: detail.registeredAt,
    avatarUrl: detail.avatarUrl,
    accountStatus: detail.accountStatus,
    careStatus:
        PATIENT_STATUSES.find(status => status === detail.careStatus) ?? null,
});

/** What the form changes, or the refusal. */
function readPatient(input: Partial<PatientInput>) {
    if (input.nin && !/^\d{11}$/.test(input.nin))
        return { error: apiError(400, "INVALID_NIN", "Enter 11 digits.") };
    if (input.phone && !/^\+\d{10,15}$/.test(input.phone))
        return {
            error: apiError(400, "INVALID_PHONE", "Enter a phone number."),
        };
    const supervisor = MOCK_SUPERVISORS.find(
        person => person.id === input.supervisorId,
    );
    if (input.supervisorId && !supervisor)
        return {
            error: apiError(
                404,
                "SUPERVISOR_NOT_FOUND",
                "Choose an active supervisor.",
            ),
        };
    return {
        values: {
            fullName: `${input.firstName} ${input.lastName}`,
            dateOfBirth: input.dateOfBirth ?? null,
            age: input.dateOfBirth ? ageOf(input.dateOfBirth) : null,
            gender: input.gender ?? null,
            address: input.address ?? null,
            phone: input.phone ?? null,
            emergencyContactName: input.emergencyContactName ?? null,
            emergencyContactRelationship:
                input.emergencyContactRelationship ?? null,
            emergencyContactPhone: input.emergencyContactPhone ?? null,
            supervisorId: supervisor?.id ?? null,
            supervisorName: supervisor?.name ?? null,
            intakeNotes: input.intakeNotes ?? null,
            ...(input.nin
                ? { ninMasked: `*******${input.nin.slice(-4)}` }
                : {}),
        },
    };
}

const assessmentView = ({
    detail,
    assessment,
}: MockPatient): AssessmentView => ({
    supervisorId: detail.supervisorId,
    supervisorName: detail.supervisorName,
    supervisorNotifiedAt: detail.supervisorNotifiedAt,
    status: assessment ? "COMPLETED" : "AWAITING_ASSESSMENT",
    assessment,
});

/** Writes a line of history and answers with the whole profile. */
function logged(
    { health }: MockPatient,
    caller: Caller,
    event: string,
    reason?: string,
) {
    health.history.unshift({
        id: newId(),
        event,
        note: reason ?? null, // ASSUMED: the reason is the note
        actorName: caller.fullName,
        at: now(),
    });
    return health;
}

const reasonMissing = () =>
    apiError(400, "REASON_REQUIRED", "Enter the reason for this update."); // ASSUMED: error code
const recordNotFound = () =>
    apiError(404, "NOT_FOUND", "This record no longer exists."); // ASSUMED: error code

/** The `add`, `update` and `remove` endpoints of one health profile list. */
function recordHandlers<Input extends { reason?: string }>(
    list: "conditions" | "medications" | "allergies",
    write: (
        input: Partial<Input>,
        before: unknown,
    ) => Response | { id: string },
) {
    const put = (patient: MockPatient, record: { id: string }) => {
        const records = patient.health[list] as { id: string | null }[];
        const index = records.findIndex(item => item.id === record.id);
        if (index === -1) records.push(record);
        else records[index] = record;
    };
    const find = ({ health }: MockPatient, id: string) =>
        (health[list] as { id: string | null }[]).find(item => item.id === id);
    return [
        onPatient(
            "post",
            `/health-profile/${list}`,
            async ({ request, patient, caller }) => {
                const record = write(await readJson<Input>(request), null);
                if (record instanceof Response) return record;
                put(patient, record);
                return logged(patient, caller, "RECORD_ADDED");
            },
        ),
        onPatient(
            "put",
            `/health-profile/${list}/:recordId`,
            async ({ request, params, patient, caller }) => {
                const before = find(patient, params.recordId);
                if (!before) return recordNotFound();
                const input = await readJson<Input>(request);
                if (!input.reason) return reasonMissing();
                const record = write(input, before);
                if (record instanceof Response) return record;
                put(patient, record);
                return logged(patient, caller, "RECORD_UPDATED", input.reason);
            },
        ),
        onPatient(
            "post",
            `/health-profile/${list}/:recordId/remove`,
            async ({ request, params, patient, caller }) => {
                const record = find(patient, params.recordId);
                if (!record) return recordNotFound();
                const { reason } = await readJson<Input>(request);
                const records = patient.health[list] as unknown[];
                records.splice(records.indexOf(record), 1);
                return logged(patient, caller, "RECORD_REMOVED", reason);
            },
        ),
    ];
}

const idOf = (before: unknown) =>
    (before as { id: string } | null)?.id ?? newId();

export const patientsHandlers = [
    // Before `/:patientId`, so `/patients/summary` never reads as an id.
    http.get(apiUrl(`${PATIENTS}/summary`), async ({ request }) => {
        await mockLatency();
        const auth = allow(request, "read");
        if (auth.error) return auth.error;
        const { patients } = getMockStore();
        const count = (status: string) =>
            patients.filter(p => p.detail.careStatus === status).length;
        const body: PatientSummary = {
            totalPatients: patients.length,
            awaitingAssessment: count("AWAITING_ASSESSMENT"),
            carePlanRequired: count("CARE_PLAN_REQUIRED"),
            activeCare: count("CARE_ACTIVE"),
            inactiveCare: count("INACTIVE_CARE"),
        };
        return HttpResponse.json(body);
    }),

    http.get(apiUrl(PATIENTS), async ({ request }) => {
        await mockLatency();
        const auth = allow(request, "read");
        if (auth.error) return auth.error;
        const params = new URL(request.url).searchParams;
        const status = params.get("status") ?? "ALL";
        const search = (params.get("search") ?? "").trim().toLowerCase();
        const rows = getMockStore()
            .patients.filter(
                ({ detail }) =>
                    (status === "ALL" || detail.careStatus === status) &&
                    [
                        detail.fullName,
                        detail.patientCode,
                        detail.phone,
                        detail.email,
                    ].some(value => value?.toLowerCase().includes(search)),
            )
            .map(toRow);
        return HttpResponse.json(pageOf(request, rows));
    }),

    http.post(apiUrl(PATIENTS), async ({ request }) => {
        await mockLatency();
        const auth = allow(request, "write");
        if (auth.error) return auth.error;
        const { patients } = getMockStore();
        const input = await readJson<PatientInput>(request);
        if (patients.some(p => p.detail.email === input.email?.toLowerCase()))
            return apiError(
                409,
                "EMAIL_IN_USE",
                "Someone already uses this email address.",
            );
        const read = readPatient(input);
        if (read.error) return read.error;
        const last = Math.max(
            0,
            ...patients.map(p => Number(p.detail.patientCode?.slice(3))),
        );
        const patient = newMockPatient({
            id: newId(),
            patientCode: `PC-${String(last + 1).padStart(6, "0")}`,
            ...read.values,
            email: input.email?.toLowerCase() ?? null,
            supervisorNotifiedAt: read.values.supervisorId ? now() : null,
            registeredAt: now(),
            registeredByName: auth.caller.fullName,
        });
        patients.unshift(patient);
        const body: PatientCreated = {
            patient: patient.detail,
            emailSent: true,
            inviteExpiresAt: null,
            devInviteLink: null,
        };
        return HttpResponse.json(body, { status: 201 });
    }),

    onPatient("get", "", ({ patient }) => patient.detail),
    onPatient("put", "", async ({ request, patient }) => {
        const input = await readJson<PatientInput>(request);
        if (input.email !== patient.detail.email)
            return apiError(
                409,
                "EMAIL_LOCKED",
                "The email address cannot change.",
            );
        const read = readPatient(input);
        return read.error ?? Object.assign(patient.detail, read.values);
    }),
    onPatient("post", "/discharge", async ({ request, patient, caller }) => {
        const input = await readJson<DischargeInput>(request);
        if (patient.visits.some(visit => visit.status === "IN_PROGRESS"))
            return apiError(
                409,
                "ACTIVE_VISIT",
                "A visit is in progress for this patient.",
            );
        patient.family = [];
        patient.plans.forEach(({ version }) => {
            if (version.status === "ACTIVE") version.status = "ENDED";
        });
        return Object.assign(patient.detail, {
            careStatus: "INACTIVE_CARE",
            dischargeReason: input.reason,
            dischargeDate: input.dischargeDate,
            dischargeSummary: input.summary,
            dischargedByName: caller.fullName,
        });
    }),
    onPatient(
        "get",
        "/export",
        ({ patient: { detail } }) =>
            new HttpResponse(
                `Field,Value\nFull name,${detail.fullName}\nPatient ID,${detail.patientCode}\n`,
                { headers: { "Content-Type": "text/csv" } },
            ),
    ),

    onPatient("get", "/assessment", ({ patient }) => assessmentView(patient)),
    onPatient("post", "/assessment/reminder", ({ patient }) => {
        if (!patient.detail.supervisorId)
            return apiError(
                409,
                "NO_SUPERVISOR",
                "Assign a supervisor to this patient first.",
            );
        if (patient.assessment)
            return apiError(
                409,
                "ALREADY_ASSESSED",
                "This patient has been assessed.",
            );
        patient.detail.supervisorNotifiedAt = now();
        return assessmentView(patient);
    }),

    onPatient("get", "/care-plans", ({ patient }) =>
        patient.plans.map(plan => plan.version),
    ),
    onPatient("post", "/care-plans", async ({ request, patient, caller }) => {
        const [newest] = patient.plans;
        if (!patient.assessment)
            return apiError(
                409,
                "ASSESSMENT_REQUIRED",
                "The assessment comes first.",
            );
        if (newest?.version.status === "DRAFT")
            return apiError(409, "DRAFT_EXISTS", "There is already a draft.");
        const plan = mockPlan(
            {
                id: newId(),
                version: (newest?.version.version ?? 0) + 1,
                status: "DRAFT",
                createdByName: caller.fullName,
                createdAt: now(),
                updatedAt: null,
                approvedByName: null,
                approvedAt: null,
            },
            (await readJson<CarePlanInput>(request)) as CarePlanInput,
            newest,
        );
        patient.plans.unshift(plan);
        return plan;
    }),
    onPatient(
        "get",
        "/care-plans/:planId",
        ({ params, patient }) =>
            patient.plans.find(p => p.version.id === params.planId) ??
            recordNotFound(),
    ),
    onPatient(
        "put",
        "/care-plans/:planId",
        async ({ request, params, patient }) => {
            const index = patient.plans.findIndex(
                p => p.version.id === params.planId,
            );
            if (index === -1) return recordNotFound();
            const { version } = patient.plans[index];
            if (version.status !== "DRAFT")
                return apiError(
                    409,
                    "NOT_A_DRAFT",
                    "Only a draft can be changed.",
                );
            patient.plans[index] = mockPlan(
                { ...version, updatedAt: now() },
                (await readJson<CarePlanInput>(request)) as CarePlanInput,
                patient.plans[index + 1],
            );
            return patient.plans[index];
        },
    ),
    onPatient(
        "post",
        "/care-plans/:planId/approve",
        ({ params, patient, caller }) => {
            const plan = patient.plans.find(
                p => p.version.id === params.planId,
            );
            if (!plan) return recordNotFound();
            if (plan.version.status !== "DRAFT")
                return apiError(
                    409,
                    "NOT_A_DRAFT",
                    "Only a draft can be approved.",
                );
            patient.plans.forEach(({ version }) => {
                if (version.status === "ACTIVE") version.status = "SUPERSEDED";
            });
            Object.assign(plan.version, {
                status: "ACTIVE",
                approvedByName: caller.fullName,
                approvedAt: now(),
            });
            patient.detail.careStatus = "CARE_ACTIVE";
            // ASSUMED: one already on the list is not added again.
            const { medications } = patient.health;
            for (const dose of plan.plan.medications ?? [])
                if (!medications.some(({ name }) => name === dose.name))
                    medications.push({
                        id: newId(),
                        name: dose.name ?? "",
                        dosage: dose.dosage ?? null,
                        route: dose.route ?? null,
                        frequency: dose.frequency ?? null,
                        doseTimes: dose.times?.join(", ") ?? null,
                        daysOfWeek: dose.daysOfWeek?.join(",") || null,
                        instructions: dose.instructions || null,
                        status: "ACTIVE",
                        startDate: null,
                        endDate: null,
                        authoredBy: "CLINICIAN",
                    });
            return plan;
        },
    ),

    onPatient("get", "/health-profile", ({ patient }) => patient.health),
    ...recordHandlers<ConditionInput>("conditions", (input, before) => ({
        ...({
            notes: null,
            diagnosedOn: null,
            addedByName: null,
            ...(before as Condition | null),
        } satisfies Partial<Condition>),
        id: idOf(before),
        name: input.name ?? "",
        authoredBy: "CLINICIAN",
        updatedAt: now(),
    })),
    ...recordHandlers<MedicationInput>("medications", (input, before) => {
        if (takesTimes(input.frequency) && !input.times?.length)
            return apiError(400, "TIMES_REQUIRED", "Enter the dose times.");
        if (takesDays(input.frequency) && !input.daysOfWeek?.length)
            return apiError(400, "DAYS_REQUIRED", "Choose the days.");
        return {
            id: idOf(before),
            name: input.name ?? "",
            dosage: input.dosage ?? null,
            route: input.route ?? null,
            frequency: input.frequency ?? null,
            doseTimes: input.times?.join(", ") ?? null,
            daysOfWeek: input.daysOfWeek?.join(",") || null,
            instructions: input.instructions ?? null,
            status: "ACTIVE",
            startDate: input.startDate ?? null,
            endDate: input.endDate ?? null,
            authoredBy: "CLINICIAN",
        };
    }),
    ...recordHandlers<AllergyInput>("allergies", (input, before) => ({
        id: idOf(before),
        name: input.name ?? "",
        reaction: input.reaction ?? null,
        severity: input.severity ?? null,
        notes: input.notes ?? null,
        authoredBy: "CLINICIAN",
        updatedAt: now(),
    })),
    onPatient(
        "put",
        "/health-profile/status",
        async ({ request, patient, caller }) => {
            const input = await readJson<HealthStatusInput>(request);
            if (!input.reason) return reasonMissing();
            if (!input.mobilityStatus || !input.cognitionStatus)
                return apiError(
                    400,
                    "VALIDATION_ERROR",
                    "Choose both statuses.",
                ); // ASSUMED: error code
            Object.assign(patient.health.status, input);
            return logged(patient, caller, "STATUS_UPDATED", input.reason);
        },
    ),
    onPatient(
        "post",
        "/updates/:updateId/review",
        async ({ request, params, patient, caller }) => {
            const { health } = patient;
            const update = health.pendingUpdates.find(
                item => item.id === params.updateId,
            );
            if (!update) return recordNotFound();
            const input = await readJson<ReviewInput>(request);
            if (input.decision === "USE_PATIENT") {
                const target = [
                    ...health.allergies,
                    ...health.medications,
                    ...health.conditions,
                ].find(item => item.id === update.targetId);
                if (target) Object.assign(target, update.proposed);
            }
            health.pendingUpdates = health.pendingUpdates.filter(
                item => item !== update,
            );
            return logged(patient, caller, "UPDATE_REVIEWED");
        },
    ),

    onPatient("get", "/devices", ({ patient }) => patient.devices),
    onPatient("post", "/devices", async ({ request, patient, caller }) => {
        const input = await readJson<DeviceInput>(request);
        const taken = getMockStore().patients.some(p =>
            p.devices.some(
                d => d.deviceRef === input.deviceRef && d.status === "ACTIVE",
            ),
        );
        if (taken)
            return apiError(
                409,
                "DEVICE_IN_USE",
                "This device is linked to another patient.",
            );
        const device: MockPatient["devices"][number] = {
            id: newId(),
            patientId: patient.detail.id,
            patientName: patient.detail.fullName,
            deviceType: input.deviceType ?? null,
            deviceRef: input.deviceRef ?? null,
            label: null,
            manufacturer: null,
            model: null,
            status: "ACTIVE",
            connectionStatus: "NEVER_CONNECTED",
            batteryPercent: null,
            inactivityHours: input.inactivityHours ?? 24,
            linkedByName: caller.fullName,
            linkedAt: now(),
            lastSeenAt: null,
            unlinkedAt: null,
            lastReading: null,
            lastReadingAt: null,
            alerts: 0,
        };
        patient.devices.push(device);
        return device;
    }),
    onPatient("delete", "/devices/:deviceId", ({ params, patient }) => {
        const device = patient.devices.find(d => d.id === params.deviceId);
        if (!device) return recordNotFound();
        return Object.assign(device, {
            status: "UNPAIRED",
            connectionStatus: "UNLINKED",
            unlinkedAt: now(),
        });
    }),

    onPatient("get", "/visits", ({ request, patient }) =>
        pageOf(request, withStatus(request, patient.visits)),
    ),
    onPatient("get", "/emar", ({ request, patient }) =>
        pageOf(request, withStatus(request, patient.doses)),
    ),

    onPatient("get", "/family", ({ patient }) => patient.family),
    onPatient("post", "/family", async ({ request, patient }) => {
        if (patient.family.length >= 2)
            return apiError(
                409,
                "FAMILY_LIMIT_REACHED",
                "A patient can have 2 family members.",
            );
        const input = await readJson<FamilyInput>(request);
        patient.family.push({
            id: newId(),
            fullName: input.fullName ?? null,
            email: input.email ?? null,
            phone: null,
            relationship: input.relationship ?? null,
            accessLevel: "VIEW_ONLY",
            status: "PENDING",
            consentStatus: "PENDING",
            invitedAt: now(),
            inviteExpiresAt: null,
            acceptedAt: null,
        });
        return patient.family;
    }),
    onPatient("delete", "/family/:memberId", ({ params, patient }) => {
        patient.family = patient.family.filter(m => m.id !== params.memberId);
        return patient.family;
    }),

    onPatient("get", "/consents", ({ patient }) => ({
        consents: patient.consents,
        history: patient.consentHistory,
    })),
    onPatient(
        "post",
        "/consents/:code/withdraw",
        async ({ request, params, patient, caller }) => {
            const consent = patient.consents.find(c => c.code === params.code);
            if (!consent?.canWithdraw)
                return apiError(
                    409,
                    "CANNOT_WITHDRAW",
                    "This consent cannot be withdrawn.",
                );
            const input = await readJson<WithdrawInput>(request);
            Object.assign(consent, {
                status: "WITHDRAWN",
                withdrawnAt: now(),
                downstreamState: "SUSPENDED",
                canWithdraw: false,
            });
            patient.consentHistory.unshift({
                id: newId(),
                reference: `EVT-${9044 + patient.consentHistory.length}`,
                code: consent.code,
                title: consent.title,
                event: "WITHDRAWN",
                method: input.method ?? null,
                requestedBy: input.requestedBy ?? null,
                relationship: input.relationship ?? null,
                reason: input.reason ?? null,
                processedBy: caller.fullName,
                createdAt: now(),
            });
            return {
                consents: patient.consents,
                history: patient.consentHistory,
            };
        },
    ),
];
