import { http, HttpResponse } from "msw/http";

import { nextDueFrom } from "@/features/clinical/lib/reviewDates";
import { BREACH_SCORE, DATA_GAP_HOURS } from "@/features/clinical/rules";
import type {
    Activity,
    Biometrics,
    ClinicalThresholds,
    Device,
    DeviceDetail,
    DoseRow,
    EmarSummary,
    EwsDetail,
    EwsReading,
    EwsRow,
    EwsSummary,
    IncidentRow,
    IncidentSummary,
    InteractionInput,
    Review,
    ReviewInput,
    ReviewSummary,
    ThresholdInput,
} from "@/features/clinical/types";
import { INACTIVITY } from "@/features/patients/hooks/useLinkPatientDeviceController";
import type { DeviceInput } from "@/features/patients/types";
import type { Permission } from "@/features/permissions/types";
import type { Page } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import { isTodayInLagos, toIsoDate } from "@/lib/format";
import { mockCaller, requirePermission, type Caller } from "@/mocks/caller";
import {
    isMockBreach,
    mockActivity,
    mockDay,
    type MockScores,
} from "@/mocks/fixtures/clinical";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `clinical` group (spec 0011): incidents, doses, early warning
 * scores, reviews and devices, backed by the mock store. Every line here fakes
 * a backend rule (`STUB:`). Codes the API docs do not name are marked
 * `ASSUMED:`, and so is all message text. Devices are the ones in the patients'
 * records, so People & Care shows the same list.
 */

const CLINICAL = "/api/v1/admin/tenant/clinical";
const now = () => new Date().toISOString();
const clinical = () => getMockStore().clinical;

type Context = {
    request: Request;
    query: URLSearchParams;
    id: string;
    caller: Caller;
};
type Answer = Response | object;

/** One endpoint, for a tenant admin with this permission. */
function on(
    method: "get" | "post" | "put" | "patch" | "delete",
    path: string,
    answer: (context: Context) => Answer | Promise<Answer>,
    action: "read" | "write" | "configure" = method === "get"
        ? "read"
        : "write",
) {
    return http[method](
        apiUrl(`${CLINICAL}${path}`),
        async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, "TENANT");
            if (auth.error) return auth.error;
            const permission: Permission = `CLINICAL_MANAGEMENT.${action}`;
            const denied = requirePermission(auth.caller, permission);
            if (denied) return denied;
            const body = await answer({
                request,
                query: new URL(request.url).searchParams,
                id: String(params.id),
                caller: auth.caller,
            });
            return body instanceof Response ? body : HttpResponse.json(body);
        },
    );
}

const notFound = () =>
    apiError(404, "NOT_FOUND", "This record does not exist."); // ASSUMED: error code
const invalid = (message: string) => apiError(400, "INVALID_INPUT", message); // ASSUMED: error code

/** The note in a save, or null when it is empty. */
const noteIn = async (request: Request) =>
    (await readJson<{ note: string }>(request)).note?.trim() || null;

function pageOf<Row>(query: URLSearchParams, rows: Row[]): Page<Row> {
    const page = Math.max(0, Number(query.get("page")) || 0);
    const size = Math.max(1, Number(query.get("size")) || 20);
    return {
        items: rows.slice(page * size, page * size + size),
        page,
        size,
        totalItems: rows.length,
        totalPages: Math.ceil(rows.length / size),
    };
}

/** True when a filter is off, or names this value. */
const fits = (query: URLSearchParams, name: string, value: string | null) => {
    const wanted = query.get(name);
    return !wanted || wanted === "ALL" || wanted === value;
};
const found = (query: URLSearchParams, ...values: (string | null)[]) => {
    const search = (query.get("search") ?? "").trim().toLowerCase();
    return values.some(value => (value ?? "").toLowerCase().includes(search));
};
const inRange = (query: URLSearchParams, at: string | null) => {
    const [from, to] = [query.get("from"), query.get("to")];
    if (!from && !to) return true;
    const day = at ? toIsoDate(at) : "";
    return day !== "" && (!from || day >= from) && (!to || day <= to);
};

// --- Incidents ---

const findIncident = (id: string) =>
    clinical().incidents.find(({ incident }) => incident.id === id);

const incidentHandlers = [
    on("get", "/incidents", ({ query }): Page<IncidentRow> =>
        pageOf(
            query,
            clinical()
                .incidents.map(({ incident }) => incident)
                .filter(
                    row =>
                        fits(query, "status", row.status) &&
                        fits(query, "severity", row.severity) &&
                        inRange(query, row.reportedAt) &&
                        found(
                            query,
                            row.reference,
                            row.patientName,
                            row.patientCode,
                            row.reportedByName,
                        ),
                ),
        ),
    ),
    // Before `/:id`, which would also match it.
    on("get", "/incidents/summary", (): IncidentSummary => {
        const rows = clinical().incidents.map(({ incident }) => incident);
        const count = (status: IncidentRow["status"]) =>
            rows.filter(row => row.status === status).length;
        return {
            total: rows.length,
            open: count("OPEN"),
            underReview: count("UNDER_REVIEW"),
            resolved: count("RESOLVED"),
            overdue: rows.filter(({ overdue }) => overdue).length,
        };
    }),
    on("get", "/incidents/:id", ({ id }) => findIncident(id) ?? notFound()),
    on("post", "/incidents/:id/review", ({ id, caller }) => {
        const detail = findIncident(id);
        if (!detail) return notFound();
        detail.incident.status = "UNDER_REVIEW";
        detail.history.unshift(mockActivity("UNDER_REVIEW", caller.fullName));
        return detail;
    }),
    on(
        "post",
        "/incidents/:id/sign-off",
        async ({ request, id, caller }) => {
            const detail = findIncident(id);
            if (!detail) return notFound();
            if (detail.incident.status === "RESOLVED")
                return apiError(
                    409,
                    "ALREADY_RESOLVED",
                    "This incident is already resolved.",
                );
            const note = await noteIn(request);
            if (!note) return invalid("Enter a note.");
            detail.incident.status = "RESOLVED";
            detail.incident.overdue = false;
            detail.history.unshift(
                mockActivity("SIGNED_OFF", caller.fullName, now(), note),
            );
            return Object.assign(detail, {
                signOffNote: note,
                signedOffByName: caller.fullName,
                signedOffAt: now(),
            });
        },
        "configure",
    ),
];

// --- eMAR ---

const findDose = (id: string) =>
    clinical().doses.find(({ dose }) => dose.id === id);

const emarHandlers = [
    on("get", "/emar", ({ query }): Page<DoseRow> =>
        pageOf(
            query,
            clinical()
                .doses.map(({ dose }) => dose)
                .filter(
                    row =>
                        fits(query, "status", row.status) &&
                        inRange(query, row.scheduledAt) &&
                        found(
                            query,
                            row.patientName,
                            row.patientCode,
                            row.medication,
                            row.visitRef,
                        ),
                ),
        ),
    ),
    on("get", "/emar/summary", (): EmarSummary => {
        const { doses } = clinical();
        const today = doses.filter(
            ({ dose }) => dose.scheduledAt && isTodayInLagos(dose.scheduledAt),
        );
        const count = (status: DoseRow["status"]) =>
            today.filter(({ dose }) => dose.status === status).length;
        return {
            scheduledToday: today.length,
            administeredToday: count("ADMINISTERED"),
            missedToday: count("MISSED"),
            pendingInteractions: doses.filter(
                ({ interaction }) => interaction?.status === "PENDING",
            ).length,
        };
    }),
    on("get", "/emar/:id", ({ id }) => findDose(id) ?? notFound()),
    on("post", "/emar/:id/interaction", async ({ request, id, caller }) => {
        const detail = findDose(id);
        if (!detail?.interaction) return notFound();
        const input = await readJson<InteractionInput>(request);
        const note = input.note?.trim();
        if (!note || !input.decision)
            return invalid("Choose a decision and enter a note.");
        Object.assign(detail.interaction, {
            status: input.decision,
            reviewNote: note,
            reviewedBy: caller.fullName,
            reviewedAt: now(),
        });
        // ASSUMED: an approved dose waits for the carer; a withheld one stays.
        if (input.decision === "APPROVED") detail.dose.status = "PENDING";
        detail.history.unshift(
            mockActivity(
                `INTERACTION_${input.decision}`,
                caller.fullName,
                now(),
                note,
            ),
        );
        return detail;
    }),
    on("post", "/emar/:id/follow-up", async ({ request, id, caller }) => {
        const detail = findDose(id);
        if (!detail) return notFound();
        const note = await noteIn(request);
        if (!note) return invalid("Enter a note.");
        detail.history.unshift(
            mockActivity("FOLLOW_UP_RECORDED", caller.fullName, now(), note),
        );
        return detail;
    }),
];

// --- Early warning scores ---

const HOUR = 3_600_000;

function toScoreRow(
    { patient, readings }: MockScores,
    thresholds: ClinicalThresholds,
): EwsRow {
    const latest = readings[0];
    const age = latest?.readAt ? Date.now() - Date.parse(latest.readAt) : null;
    const gap = age === null || age > thresholds.dataGapHours * HOUR;
    return {
        ...patient,
        latestScore: latest?.score ?? null,
        trend: readings
            .slice(0, 3)
            .map(({ score }) => score)
            .reverse(),
        readAt: latest?.readAt ?? null,
        status: gap
            ? "DATA_GAP"
            : isMockBreach(latest, thresholds)
              ? "THRESHOLD_BREACH"
              : "WITHIN_THRESHOLD",
    };
}
const scoreRows = () =>
    clinical().scores.map(scores => toScoreRow(scores, clinical().thresholds));

const ewsHandlers = [
    on("get", "/ews", ({ query }): Page<EwsRow> =>
        pageOf(
            query,
            scoreRows().filter(
                row =>
                    fits(query, "status", row.status) &&
                    found(query, row.patientName, row.patientCode),
            ),
        ),
    ),
    on("get", "/ews/summary", (): EwsSummary => {
        const rows = scoreRows();
        const count = (status: EwsRow["status"]) =>
            rows.filter(row => row.status === status).length;
        return {
            upToDate: rows.length - count("DATA_GAP"),
            dataGaps: count("DATA_GAP"),
            breaches: count("THRESHOLD_BREACH"),
            monitored: rows.length,
            thresholds: clinical().thresholds,
        };
    }),
    on("get", "/ews/thresholds", () => clinical().thresholds),
    on(
        "put",
        "/ews/thresholds",
        async ({ request, caller }) => {
            const input = await readJson<ThresholdInput>(request);
            const within = (
                value: number | undefined,
                { min, max }: { min: number; max: number },
            ) => value !== undefined && value >= min && value <= max;
            if (!within(input.breachScore, BREACH_SCORE))
                return invalid("The breach score must be 1 to 20.");
            if (!within(input.dataGapHours, DATA_GAP_HOURS))
                return invalid("The data gap must be 1 to 168 hours.");
            return Object.assign(clinical().thresholds, input, {
                signedOff: true,
                updatedBy: caller.fullName,
                updatedAt: now(),
            });
        },
        "configure",
    ),
    on("get", "/ews/:id", ({ id }): EwsDetail | Response => {
        const { scores, thresholds } = clinical();
        const mine = scores.find(({ patient }) => patient.patientId === id);
        if (!mine) return notFound();
        const history = mine.readings.map((reading): EwsReading => ({
            ...reading,
            breach: isMockBreach(reading, thresholds),
        }));
        return {
            patient: toScoreRow(mine, thresholds),
            latest: history[0] ?? null,
            history,
        };
    }),
];

// --- Reviews ---

const findReview = (id: string) =>
    clinical().reviews.find(({ review }) => review.id === id);

/** An open review's status, from its due date. */
const reviewStatus = (dueOn: string, overdueAfterDays: number) =>
    dueOn < mockDay(-overdueAfterDays)
        ? "OVERDUE"
        : dueOn <= mockDay(7)
          ? "DUE_SOON"
          : "UPCOMING";

function newReview(
    input: Pick<Review, "patientId" | "cycle" | "dueOn"> & Partial<Review>,
    by: string,
) {
    const person = getMockStore().patients.find(
        ({ detail }) => detail.id === input.patientId,
    );
    const overdueAfterDays = input.overdueAfterDays ?? 7;
    const detail = {
        review: {
            id: crypto.randomUUID(),
            patientName: person?.detail.fullName ?? null,
            patientCode: person?.detail.patientCode ?? null,
            lastReviewOn: null,
            notes: null,
            reviewNote: null,
            completedAt: null,
            completedByName: null,
            scheduledByName: by,
            ...input,
            overdueAfterDays,
            status: reviewStatus(input.dueOn ?? mockDay(0), overdueAfterDays),
        } satisfies Review,
        history: [mockActivity("REVIEW_SCHEDULED", by)],
    };
    clinical().reviews.unshift(detail);
    return detail;
}

const reviewHandlers = [
    on("get", "/reviews", ({ query }): Page<Review> => {
        const upcoming = query.get("status") === "UPCOMING";
        return pageOf(
            query,
            clinical()
                .reviews.map(({ review }) => review)
                .filter(
                    row =>
                        (fits(query, "status", row.status) ||
                            (upcoming && row.status === "DUE_SOON")) &&
                        fits(query, "cycle", row.cycle) &&
                        found(query, row.patientName, row.patientCode),
                ),
        );
    }),
    on("get", "/reviews/summary", (): ReviewSummary => {
        const rows = clinical().reviews.map(({ review }) => review);
        const count = (status: Review["status"]) =>
            rows.filter(row => row.status === status).length;
        return {
            totalScheduled: rows.length - count("COMPLETED"),
            upcoming: count("DUE_SOON"),
            overdue: count("OVERDUE"),
            completedThisMonth: count("COMPLETED"),
        };
    }),
    on("post", "/reviews", async ({ request, caller }) => {
        const input = await readJson<ReviewInput>(request);
        const { patientId, cycle, dueOn } = input;
        if (!patientId || !cycle || !dueOn)
            return invalid("Choose a patient, a cycle and a due date.");
        const taken = clinical().reviews.some(
            ({ review }) =>
                review.patientId === patientId &&
                review.cycle === cycle &&
                review.status !== "COMPLETED",
        );
        if (taken)
            return apiError(
                409,
                "ALREADY_SCHEDULED",
                "An open review with this cycle exists.",
            );
        return newReview(
            {
                patientId,
                cycle,
                dueOn,
                overdueAfterDays: input.overdueAfterDays ?? 7,
                notes: input.notes ?? null,
            },
            caller.fullName,
        );
    }),
    on("get", "/reviews/:id", ({ id }) => findReview(id) ?? notFound()),
    on("put", "/reviews/:id", async ({ request, id, caller }) => {
        const detail = findReview(id);
        if (!detail) return notFound();
        const { review } = detail;
        if (review.status === "COMPLETED")
            return apiError(
                409,
                "ALREADY_COMPLETED",
                "A completed review cannot change.",
            ); // ASSUMED: error code
        const input = await readJson<ReviewInput>(request);
        const dueOn = input.dueOn ?? mockDay(0);
        const overdueAfterDays =
            input.overdueAfterDays ?? review.overdueAfterDays;
        Object.assign(review, {
            dueOn,
            overdueAfterDays,
            notes: input.notes || null,
            status: reviewStatus(dueOn, overdueAfterDays),
        });
        detail.history.unshift(
            mockActivity("SCHEDULE_CHANGED", caller.fullName),
        );
        return detail;
    }),
    on("post", "/reviews/:id/complete", async ({ request, id, caller }) => {
        const detail = findReview(id);
        if (!detail) return notFound();
        const { review } = detail;
        if (review.status === "COMPLETED")
            return apiError(
                409,
                "ALREADY_COMPLETED",
                "This review is already completed.",
            ); // ASSUMED: error code
        const note = await noteIn(request);
        if (!note) return invalid("Enter a note.");
        Object.assign(review, {
            status: "COMPLETED",
            reviewNote: note,
            completedAt: now(),
            completedByName: caller.fullName,
            lastReviewOn: mockDay(0),
        });
        detail.history.unshift(
            mockActivity("REVIEW_COMPLETED", caller.fullName, now(), note),
        );
        if (review.cycle)
            newReview(
                {
                    patientId: review.patientId,
                    cycle: review.cycle,
                    dueOn: nextDueFrom(mockDay(0), review.cycle),
                    overdueAfterDays: review.overdueAfterDays,
                    lastReviewOn: mockDay(0),
                },
                caller.fullName,
            );
        return detail;
    }),
];

// --- Devices ---

const findPatient = (id: string) =>
    getMockStore().patients.find(({ detail }) => detail.id === id);

/** A device and the patient whose record holds it. */
function findDevice(id: string) {
    for (const patient of getMockStore().patients) {
        const device = patient.devices.find(d => d.id === id);
        if (device) return { patient, device };
    }
    return null;
}
type Person = NonNullable<ReturnType<typeof findPatient>>;

const withPatient = (device: Device, { detail }: Person): Device => ({
    ...device,
    patientId: detail.id,
    patientName: detail.fullName,
});
const consentOf = ({ consents }: Person) =>
    consents.find(({ code }) => code === "DEVICE_DATA_INTEGRATION")?.status ??
    "NOT_CAPTURED";
const historyOf = (device: Device): Activity[] =>
    (clinical().deviceHistory[device.id] ??= [
        mockActivity(
            "DEVICE_LINKED",
            device.linkedByName,
            device.linkedAt ?? now(),
        ),
    ]);
const toDetail = (device: Device, person: Person): DeviceDetail => ({
    device: withPatient(device, person),
    consentStatus: consentOf(person),
    history: historyOf(device),
});

const deviceHandlers = [
    on("get", "/biometrics/:id", ({ id }): Biometrics | Response => {
        const person = findPatient(id);
        if (!person) return notFound();
        return {
            patientId: id,
            consentStatus: consentOf(person),
            devices: person.devices.map(device => withPatient(device, person)),
        };
    }),
    on("post", "/biometrics/:id/devices", async ({ request, id, caller }) => {
        const person = findPatient(id);
        if (!person) return notFound();
        if (consentOf(person) !== "ACTIVE")
            return apiError(
                409,
                "CONSENT_REQUIRED",
                "Device consent is missing.",
            );
        const input = await readJson<DeviceInput>(request);
        const taken = getMockStore().patients.some(({ devices }) =>
            devices.some(
                d => d.deviceRef === input.deviceRef && d.status === "ACTIVE",
            ),
        );
        if (taken)
            return apiError(409, "DEVICE_IN_USE", "This device is in use.");
        const device: Device = {
            id: crypto.randomUUID(),
            patientId: null,
            patientName: null,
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
        person.devices.push(device);
        return withPatient(device, person);
    }),
    on("get", "/devices/:id", ({ id }) => {
        const hit = findDevice(id);
        return hit ? toDetail(hit.device, hit.patient) : notFound();
    }),
    on("patch", "/devices/:id", async ({ request, id, caller }) => {
        const hit = findDevice(id);
        if (!hit) return notFound();
        const { inactivityHours } = await readJson<DeviceInput>(request);
        if (
            !inactivityHours ||
            inactivityHours < INACTIVITY.min ||
            inactivityHours > INACTIVITY.max
        )
            return invalid("The limit must be 1 to 720 hours.");
        hit.device.inactivityHours = inactivityHours;
        historyOf(hit.device).unshift(
            mockActivity("INACTIVITY_LIMIT_CHANGED", caller.fullName),
        );
        return toDetail(hit.device, hit.patient);
    }),
    on("delete", "/devices/:id", ({ id, caller }) => {
        const hit = findDevice(id);
        if (!hit) return notFound();
        historyOf(hit.device).unshift(
            mockActivity("DEVICE_UNLINKED", caller.fullName),
        );
        Object.assign(hit.device, {
            status: "UNPAIRED",
            connectionStatus: "UNLINKED",
            unlinkedAt: now(),
        });
        return withPatient(hit.device, hit.patient);
    }),
];

export const clinicalHandlers = [
    ...incidentHandlers,
    ...emarHandlers,
    ...ewsHandlers,
    ...reviewHandlers,
    ...deviceHandlers,
];
