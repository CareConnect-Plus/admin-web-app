import { http, HttpResponse } from "msw/http";

import type {
    Announcement,
    AnnouncementCounts,
    AnnouncementInput,
} from "@/features/announcements/types";
import {
    fillSampleData,
    hasUnknownMergeField,
} from "@/features/notification-templates/mergeFields";
import type {
    NotificationTemplate,
    TemplateInput,
    TemplatePreview,
} from "@/features/notification-templates/types";
import { apiUrl } from "@/lib/api/url";
import type { Page } from "@/lib/api/types";
import { mockCaller, requirePermission, type Caller } from "@/mocks/caller";
import { apiError, mockLatency, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

/*
 * The mock `announcements` group: platform announcements and notification
 * templates (spec 0026), backed by the mock store. Every line here fakes a
 * backend rule (`STUB:`).
 */

type Call = { request: Request; id: string; caller: Caller };
type Answer = (call: Call) => Response | object | Promise<Response | object>;

/** One endpoint, for a platform admin who may read or change settings. */
function on(
    method: "get" | "post" | "put",
    path: string,
    answer: Answer,
    status = 200,
) {
    return http[method](
        apiUrl(`/api/v1/admin/sys${path}`),
        async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, "PLATFORM");
            if (auth.error) return auth.error;
            const denied = requirePermission(
                auth.caller,
                method === "get"
                    ? "SYSTEM_CONFIGURATION.read"
                    : "SYSTEM_CONFIGURATION.write",
            );
            if (denied) return denied;
            const body = await answer({
                request,
                id: String(params.id),
                caller: auth.caller,
            });
            return body instanceof Response
                ? body
                : HttpResponse.json(body, { status });
        },
    );
}

const invalid = (message: string) => apiError(400, "VALIDATION_ERROR", message); // ASSUMED: error code

/* Announcements */

function audienceLabel({ audience, audienceIds }: Announcement) {
    if (!audience) return null;
    if (audience === "ALL") return "All tenants";
    if (audience === "TENANTS")
        return `${audienceIds.length} specific tenant${audienceIds.length === 1 ? "" : "s"}`;
    const { plans } = getMockStore();
    const names = audienceIds.map(
        code => plans.find(plan => plan.code === code)?.name ?? code,
    );
    return `${names.length === 1 ? "Plan" : "Plans"}: ${names.join(", ")}`;
}

const withLabel = (found: Announcement): Announcement => ({
    ...found,
    audienceLabel: audienceLabel(found),
});

/** Answers with the announcement, or 404. */
const onAnnouncement =
    (answer: (found: Announcement, call: Call) => ReturnType<Answer>): Answer =>
    call => {
        const found = getMockStore().announcements.find(
            ({ id }) => id === call.id,
        );
        return found
            ? answer(found, call)
            : apiError(
                  404,
                  "ANNOUNCEMENT_NOT_FOUND", // ASSUMED: error code
                  "This announcement does not exist.",
              );
    };

function replace(next: Announcement) {
    const store = getMockStore();
    store.announcements = store.announcements.map(old =>
        old.id === next.id ? next : old,
    );
    return withLabel(next);
}

const list: Answer = ({ request }) => {
    const query = new URL(request.url).searchParams;
    const status = query.get("status") ?? "ALL";
    const search = (query.get("search") ?? "").toLowerCase();
    const page = Number(query.get("page") ?? 0);
    const size = Number(query.get("size") ?? 10);
    const found = getMockStore().announcements.filter(
        a =>
            (status === "ALL" || a.status === status) &&
            `${a.title} ${a.reference}`.toLowerCase().includes(search), // ASSUMED: what the search looks at
    );
    return {
        items: found.slice(page * size, (page + 1) * size).map(withLabel),
        page,
        size,
        totalItems: found.length,
        totalPages: Math.ceil(found.length / size),
    } satisfies Page<Announcement>;
};

const summary: Answer = () => {
    const { announcements } = getMockStore();
    const count = (status: Announcement["status"]) =>
        announcements.filter(a => a.status === status).length;
    return {
        total: announcements.length,
        sent: count("SENT"),
        scheduled: count("SCHEDULED"),
    } satisfies AnnouncementCounts;
};

const STATUS_AFTER = {
    DRAFT: "DRAFT",
    SEND: "SENT",
    SCHEDULE: "SCHEDULED",
} as const;

/** What a compose or an edit changes, or the response that refuses it. */
async function changesFrom(request: Request) {
    const input = await readJson<AnnouncementInput>(request);
    const { action = "DRAFT", audience = null, audienceIds = [] } = input;
    if (!input.title) return invalid("Enter the announcement title.");
    // ASSUMED: a draft may leave the rest out.
    if (action !== "DRAFT") {
        if (!input.body || !input.delivery || !audience)
            return invalid("Fill in every field before sending.");
        if (audience !== "ALL" && audienceIds.length === 0)
            return invalid("Choose who receives it.");
    }
    if (
        action === "SCHEDULE" &&
        !(Date.parse(input.scheduledFor ?? "") > Date.now())
    )
        return invalid("The send time must be in the future.");
    return {
        title: input.title,
        body: input.body || null,
        delivery: input.delivery ?? null,
        audience,
        audienceIds,
        status: STATUS_AFTER[action],
        scheduledFor:
            action === "SCHEDULE" ? (input.scheduledFor ?? null) : null,
        sentAt: action === "SEND" ? new Date().toISOString() : null,
        ...(action === "SEND"
            ? reachOf({ audience, audienceIds })
            : { organisationsReached: null, adminsReached: null }),
    } satisfies Partial<Announcement>;
}

const compose: Answer = async ({ request, caller }) => {
    const changes = await changesFrom(request);
    if (changes instanceof Response) return changes;
    const store = getMockStore();
    const number =
        Math.max(
            100,
            ...store.announcements.map(a => Number(a.reference.slice(4))),
        ) + 1;
    const made: Announcement = {
        ...changes,
        id: `stub-announcement-${number}`,
        reference: `ANN-${number}`,
        audienceLabel: null,
        createdByName: caller.fullName,
        createdByRole: caller.roleName,
        createdAt: new Date().toISOString(),
    };
    store.announcements = [made, ...store.announcements];
    return withLabel(made);
};

/** STUB: every active organisation it is for, with two admins each. */
function reachOf({
    audience,
    audienceIds,
}: Pick<Announcement, "audience" | "audienceIds">) {
    const organisationsReached = getMockStore().tenants.filter(
        ({ tenant }) =>
            tenant.status === "ACTIVE" &&
            (audience === "ALL" ||
                audienceIds.includes(
                    (audience === "PLANS" ? tenant.planCode : tenant.id) ?? "",
                )),
    ).length;
    return { organisationsReached, adminsReached: organisationsReached * 2 };
}

const isOpen = ({ status }: Announcement) =>
    status === "DRAFT" || status === "SCHEDULED";

const notEditable = () =>
    apiError(
        409,
        "NOT_EDITABLE",
        "A sent or cancelled announcement can no longer change.",
    );

const edit = onAnnouncement(async (found, { request }) => {
    if (!isOpen(found)) return notEditable();
    const changes = await changesFrom(request);
    return changes instanceof Response
        ? changes
        : replace({ ...found, ...changes });
});

const send = onAnnouncement(found => {
    if (!isOpen(found)) return notEditable();
    if (!found.body || !found.delivery || !found.audience)
        return invalid("Fill in every field before sending.");
    return replace({
        ...found,
        status: "SENT",
        scheduledFor: null,
        sentAt: new Date().toISOString(),
        ...reachOf(found),
    });
});

const cancel = onAnnouncement(found =>
    found.status === "SCHEDULED"
        ? replace({ ...found, status: "CANCELLED" })
        : apiError(
              409, // ASSUMED: status and error code
              "NOT_SCHEDULED",
              "Only a scheduled announcement can be cancelled.",
          ),
);

/* Notification templates */

const onTemplate =
    (
        answer: (found: NotificationTemplate, call: Call) => ReturnType<Answer>,
    ): Answer =>
    call => {
        const found = getMockStore().templates.find(({ id }) => id === call.id);
        return found
            ? answer(found, call)
            : apiError(
                  404,
                  "TEMPLATE_NOT_FOUND", // ASSUMED: error code
                  "This template does not exist.",
              );
    };

async function wordingFrom({ request, caller }: Call) {
    const { type, name, subject, body } =
        await readJson<TemplateInput>(request);
    if (!type || !name || !subject || !body)
        return invalid("Fill in every field.");
    if (hasUnknownMergeField(subject) || hasUnknownMergeField(body))
        return apiError(
            400,
            "UNKNOWN_MERGE_FIELD",
            "Use only {{organization_name}} and {{renewal_date}}.",
        );
    return {
        type,
        name,
        subject,
        body,
        updatedByName: caller.fullName,
        updatedAt: new Date().toISOString(),
    };
}

const createTemplate: Answer = async call => {
    const wording = await wordingFrom(call);
    if (wording instanceof Response) return wording;
    const made = { ...wording, id: crypto.randomUUID() };
    const store = getMockStore();
    store.templates = [made, ...store.templates];
    return made;
};

const editTemplate = onTemplate(async (found, call) => {
    const wording = await wordingFrom(call);
    if (wording instanceof Response) return wording;
    const next = { ...found, ...wording };
    const store = getMockStore();
    store.templates = store.templates.map(old =>
        old.id === next.id ? next : old,
    );
    return next;
});

const ANNOUNCEMENTS = "/announcements";
const TEMPLATES = "/notification-templates";

// The fixed path comes before `/:id`, which would also match it.
export const announcementsHandlers = [
    on("get", ANNOUNCEMENTS, list),
    on("get", `${ANNOUNCEMENTS}/summary`, summary),
    on("get", `${ANNOUNCEMENTS}/:id`, onAnnouncement(withLabel)),
    on("post", ANNOUNCEMENTS, compose, 201),
    on("put", `${ANNOUNCEMENTS}/:id`, edit),
    on("post", `${ANNOUNCEMENTS}/:id/send`, send),
    on("post", `${ANNOUNCEMENTS}/:id/cancel`, cancel),
    on("get", TEMPLATES, ({ request }) => {
        const type = new URL(request.url).searchParams.get("type") ?? "ALL";
        return getMockStore().templates.filter(
            template => type === "ALL" || template.type === type,
        );
    }),
    on(
        "get",
        `${TEMPLATES}/:id`,
        onTemplate(found => found),
    ),
    on(
        "get",
        `${TEMPLATES}/:id/preview`,
        onTemplate(({ subject, body }): TemplatePreview => ({
            subject: fillSampleData(subject ?? ""),
            body: fillSampleData(body ?? ""),
        })),
    ),
    on("post", TEMPLATES, createTemplate, 201),
    on("put", `${TEMPLATES}/:id`, editTemplate),
];
