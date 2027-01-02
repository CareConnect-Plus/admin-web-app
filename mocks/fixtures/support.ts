import type { PlatformAdmin } from "@/features/admins/types";
import type {
    EscalatedTicket,
    EscalatedTicketDetail,
    TicketActivity,
} from "@/features/escalations/types";
import type { PickerOption } from "@/features/pickers/types";
import type {
    SupportTicket,
    SupportTicketDetail,
} from "@/features/support/types";

/*
 * STUB: made up tickets for the mock `support` group: an organisation's own
 * queue (spec 0016) and the platform team's L3 queue (spec 0027). Words follow
 * the Figma (nodes 4458:53295, 4604:121441 and 4604:121583). Times count from
 * when the store is seeded, so "2h 15m" over a deadline stays true.
 */

export type MockSupport = {
    /** Newest first. */
    tickets: SupportTicketDetail[];
    /** Newest first. Apart from `tickets`: one portal is open at a time. */
    escalated: EscalatedTicketDetail[];
};

const HOUR = 60;
const DAY = 24 * HOUR;

const uuid = (kind: number, n: number) =>
    `${kind}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** The id of the organisation's ticket TCK-`n`. */
export const mockTicketId = (n: number) => uuid(8, n);
/** The id of the person who raised TCK-`n`. */
export const mockRequesterId = (n: number) => uuid(8, 40_000 + n);
/** The id of the conversation on TCK-`n`, for the tickets that have one. */
export const mockChatId = (n: number) => uuid(8, 50_000 + n);
/** The tickets whose requester has a conversation (`fixtures/messages.ts`). */
const WITH_CHAT = [1044, 1043, 1042];
/** The id of the platform team's ticket TCK-`n`. */
export const mockEscalatedId = (n: number) => uuid(8, 10_000 + n);

export const fromNow = (minutes: number) =>
    new Date(Date.now() + minutes * 60_000).toISOString();

let entries = 0;
/** One audit log line, `minutes` from now. */
export const ticketEvent = (
    event: string,
    actorName: string | null,
    minutes = 0,
    note: string | null = null,
): TicketActivity => ({
    id: uuid(9, ++entries),
    event,
    actorName,
    note,
    at: fromNow(minutes),
});

const NAMES = ["Chidinma Eze", "Kemi Balogun", "Ifeanyi Okoro", "Halima Bello"];

/** The organisation's active admins. */
export const MOCK_AGENTS: PickerOption[] = NAMES.map((name, i) => ({
    id: uuid(8, 20_000 + i),
    name,
    detail: null,
}));

const admin = (
    n: number,
    fullName: string,
    status: PlatformAdmin["status"] = "ACTIVE",
): PlatformAdmin => ({
    id: uuid(8, 30_000 + n),
    adminId: `ADM-${String(n + 1).padStart(5, "0")}`,
    fullName,
    email: `${fullName.toLowerCase().replace(" ", ".")}@careconnect.test`,
    avatarUrl: null,
    roleId: null,
    roleName: "Support Lead",
    status,
    lastLoginAt: null,
    createdAt: "2026-10-01T09:00:00Z",
});
/** Platform admins. Only the active ones can take a ticket. */
export const MOCK_PLATFORM_ADMINS: PlatformAdmin[] = [
    ...NAMES.map((name, i) => admin(i, name)),
    admin(4, "Tobi Adewale", "SUSPENDED"),
    admin(5, "Ruth Danladi", "INVITED"),
];

// --- The organisation's queue ---

type Person = readonly [name: string, role: string];
type TicketSeed = {
    n: number;
    subject: string;
    description?: string;
    issueType: string;
    by: Person;
    status: SupportTicket["status"];
    level?: SupportTicket["level"];
    /** Which of `MOCK_AGENTS` holds it. */
    agent?: number;
    sla: SupportTicket["slaStatus"];
    /** Minutes from now; negative is in the past. */
    due: number;
    raised: number;
    resolution?: string;
    escalation?: string;
};

function ticket(seed: TicketSeed): SupportTicketDetail {
    const agent = seed.agent === undefined ? null : MOCK_AGENTS[seed.agent];
    const [name, role] = seed.by;
    const resolved = seed.resolution ? seed.due - 30 : null;
    const escalated = seed.escalation ? seed.raised + 90 : null;
    return {
        ticket: {
            id: mockTicketId(seed.n),
            reference: `TCK-${seed.n}`,
            issueType: seed.issueType,
            subject: seed.subject,
            raisedById: mockRequesterId(seed.n),
            raisedByName: name,
            raisedByRole: role,
            level: seed.level ?? "L2",
            agentId: agent?.id ?? null,
            agentName: agent?.name ?? null,
            status: seed.status,
            slaDueAt: fromNow(seed.due),
            slaStatus: seed.sla,
            createdAt: fromNow(seed.raised),
            resolvedAt: resolved === null ? null : fromNow(resolved),
        },
        description: seed.description ?? seed.subject,
        conversationId: WITH_CHAT.includes(seed.n) ? mockChatId(seed.n) : null,
        resolution: seed.resolution ?? null,
        startedAt: seed.status === "OPEN" ? null : fromNow(seed.raised + 30),
        escalatedAt: escalated === null ? null : fromNow(escalated),
        escalationReason: seed.escalation ? "CONFIRMED_BUG" : null,
        escalationSummary: seed.escalation ?? null,
        // prettier-ignore
        history: [
            ...(resolved === null ? [] : [ticketEvent("Ticket resolved", agent?.name ?? "Platform team", resolved)]),
            ...(seed.sla === "BREACHED" ? [ticketEvent("SLA threshold breached", "SLA Monitor", seed.due)] : []),
            ...(escalated === null ? [] : [ticketEvent("Escalated to L3 Platform", agent?.name ?? null, escalated)]),
            ...(agent ? [ticketEvent(`Assigned to ${agent.name}`, "Operations Lead", seed.raised + 20)] : []),
            ticketEvent("Raised ticket in mobile app", `${name} (${role})`, seed.raised),
        ],
    };
}

const DANIEL: Person = ["Daniel Obi", "CARER"];
const older = (
    n: number,
    subject: string,
    issueType: string,
    by: Person,
    agent: number,
): TicketSeed => ({
    n,
    subject,
    issueType,
    by,
    agent,
    status: "RESOLVED",
    sla: n === 1036 ? "MISSED" : "MET",
    due: -(1044 - n) * DAY,
    raised: -(1044 - n) * DAY - 2 * HOUR,
    resolution: `${subject}: fixed and confirmed with the requester.`,
});

const seedTickets = (): SupportTicketDetail[] =>
    (
        [
            {
                n: 1044,
                subject: "Patient PIN signature screen freezes on offline sync",
                description:
                    'In an area with weak mobile signal, tapping "Verify Patient PIN" hangs on a spinner and prevents checkout completion.',
                issueType: "APP_ACCESS",
                by: DANIEL,
                status: "OPEN",
                sla: "BREACHED",
                due: -80,
                raised: -200,
            },
            {
                n: 1043,
                subject: "Weekend visits missing from supervisor rota view",
                issueType: "VISIT_SCHEDULING",
                by: ["Tunde Adebayo", "SUPERVISOR"],
                status: "IN_PROGRESS",
                agent: 0,
                sla: "AT_RISK",
                due: 28,
                raised: -92,
            },
            {
                n: 1042,
                subject: "Unable to submit visit notes",
                issueType: "BUG_REPORT",
                by: ["Gbemi Olatunde", "CARER"],
                status: "RESOLVED",
                level: "L3",
                agent: 0,
                sla: "MET",
                due: -DAY,
                raised: -2 * DAY,
                escalation: "Submitting a note returns a blank error.",
                resolution:
                    "The notes screen saves again from version 4.12.1 of the app.",
            },
            {
                n: 1041,
                subject: "Course completion not syncing to competency record",
                issueType: "TRAINING",
                by: ["Mary Adekunle", "CARER"],
                status: "ESCALATED",
                level: "L3",
                agent: 0,
                sla: "PAUSED",
                due: -3 * HOUR,
                raised: -2 * DAY,
                escalation:
                    "The course shows as complete, but the record still lists it as outstanding.",
            },
            older(
                1040,
                "How do I withdraw consent for data sharing?",
                "CONSENT_PRIVACY",
                ["Sola Akinwale", "PATIENT"],
                1,
            ),
            older(
                1039,
                "Family member cannot see consent history",
                "CONSENT_PRIVACY",
                ["Ibrahim Musa", "PATIENT"],
                1,
            ),
            older(
                1038,
                "Wallet balance not updated after payout",
                "PAYMENTS",
                ["Bisi Ogunleye", "CARER"],
                2,
            ),
            older(
                1037,
                "Reset my app PIN",
                "APP_ACCESS",
                ["Emeka Nnadi", "CARER"],
                2,
            ),
            older(
                1036,
                "Visit shows wrong patient address",
                "VISIT_SCHEDULING",
                ["Funke Adeyemi", "SUPERVISOR"],
                3,
            ),
            older(
                1035,
                "Where do I find my training certificates?",
                "TRAINING",
                ["Grace Eke", "CARER"],
                3,
            ),
            older(
                1034,
                "Payout delayed past the usual date",
                "PAYMENTS",
                ["Yusuf Danjuma", "CARER"],
                1,
            ),
            older(
                1033,
                "Update the emergency contact on my profile",
                "CONSENT_PRIVACY",
                ["Ngozi Uche", "PATIENT"],
                1,
            ),
        ] satisfies TicketSeed[]
    ).map(ticket);

// --- The platform team's queue ---

type EscalatedSeed = {
    n: number;
    tenant: readonly [name: string, slug: string];
    subject: string;
    summary: string;
    type: NonNullable<EscalatedTicket["escalationType"]>;
    status: EscalatedTicket["status"];
    /** Which of `MOCK_PLATFORM_ADMINS` holds it. */
    engineer?: number;
    sla: NonNullable<EscalatedTicket["slaStatus"]>;
    /** Minutes from now; negative is in the past. */
    due: number;
    escalated: number;
    resolution?: string;
};

function escalatedTicket(seed: EscalatedSeed): EscalatedTicketDetail {
    const engineer =
        seed.engineer === undefined
            ? null
            : MOCK_PLATFORM_ADMINS[seed.engineer];
    const who = engineer?.fullName ?? "Platform team";
    const started = seed.status === "OPEN" ? null : seed.escalated + 40;
    const resolved = seed.resolution ? seed.due - HOUR : null;
    return {
        ticket: {
            id: mockEscalatedId(seed.n),
            reference: `TCK-${seed.n}`,
            tenantName: seed.tenant[0],
            tenantSlug: seed.tenant[1],
            subject: seed.subject,
            escalationType: seed.type,
            engineerId: engineer?.id ?? null,
            engineerName: engineer?.fullName ?? null,
            status: seed.status,
            slaDueAt: fromNow(seed.due),
            slaStatus: seed.sla,
            escalatedAt: fromNow(seed.escalated),
        },
        description: null,
        summary: seed.summary,
        escalatedByName: "L2 Support Desk",
        startedAt: started === null ? null : fromNow(started),
        resolvedAt: resolved === null ? null : fromNow(resolved),
        resolution: seed.resolution ?? null,
        // prettier-ignore
        history: [
            ...(resolved === null ? [] : [ticketEvent("Ticket resolved", who, resolved)]),
            ...(seed.sla === "BREACHED" ? [ticketEvent("SLA threshold breached (L3 window exceeded)", "SLA Monitor", seed.due)] : []),
            ...(started === null ? [] : [ticketEvent("Progress started", who, started)]),
            ticketEvent("Escalated to L3 Platform", "L2 Support Desk", seed.escalated),
            ticketEvent("Raised ticket in mobile app", "Daniel Obi (Carer)", seed.escalated - 2 * HOUR),
        ],
    };
}

const seedEscalated = (): EscalatedTicketDetail[] =>
    (
        [
            {
                n: 1044,
                tenant: ["Lagos HomeCare Specialists", "Ten-1001"],
                subject:
                    "eMAR signature PDF export fails on Android tablet browsers",
                summary:
                    "Multiple care coordinators reported a 500 error when exporting signed eMAR shift PDFs during inspection reviews.",
                type: "CONFIRMED_BUG",
                status: "IN_PROGRESS",
                engineer: 0,
                sla: "BREACHED",
                due: -(2 * HOUR + 15),
                escalated: -(26 * HOUR + 15),
            },
            {
                n: 1043,
                tenant: ["Abuja Nursing Group", "Ten-1002"],
                subject: "Weekend visits missing from supervisor rota view",
                summary:
                    "Supervisors cannot see Saturday and Sunday visits in the weekly rota, although carers still receive them in the app.",
                type: "CONFIRMED_BUG",
                status: "OPEN",
                engineer: 0,
                sla: "BREACHED",
                due: -48,
                escalated: -(24 * HOUR + 48),
            },
            {
                n: 1042,
                tenant: ["HavenCare Services", "Ten-1003"],
                subject: "Bulk export for signed visit notes",
                summary:
                    "The tenant needs to export signed visit notes for many patients at once before each inspection.",
                type: "APPROVED_ENHANCEMENT",
                status: "IN_PROGRESS",
                engineer: 0,
                sla: "AT_RISK",
                due: 2 * HOUR + 35,
                escalated: -(21 * HOUR + 25),
            },
            {
                n: 1041,
                tenant: ["Bright Care", "Ten-1004"],
                subject: "Patient PIN signature screen freezes on offline sync",
                summary:
                    "Verifying a patient PIN without mobile signal hangs on a spinner and stops the carer from completing checkout.",
                type: "CONFIRMED_BUG",
                status: "OPEN",
                sla: "ON_TRACK",
                due: 14 * HOUR + 10,
                escalated: -(9 * HOUR + 50),
            },
            {
                n: 1040,
                tenant: ["Grace Specialist Care", "Ten-1005"],
                subject: "Add a second emergency contact to patient profiles",
                summary:
                    "Families asked for a second emergency contact, approved as an enhancement after the September review.",
                type: "APPROVED_ENHANCEMENT",
                status: "RESOLVED",
                sla: "MET",
                due: -2 * DAY,
                escalated: -3 * DAY,
                resolution:
                    "Patient profiles now hold two emergency contacts, and both show in the carer app.",
            },
            {
                n: 1039,
                tenant: ["Hope Specialist Care", "Ten-1006"],
                subject: "Payslip download returns an empty file",
                summary:
                    "Carers who opened their October payslip in the app received an empty PDF.",
                type: "CONFIRMED_BUG",
                status: "RESOLVED",
                engineer: 1,
                sla: "MET",
                due: -3 * DAY,
                escalated: -4 * DAY,
                resolution:
                    "The payslip service was sending the file before it finished writing. Fixed and released.",
            },
            {
                n: 1038,
                tenant: ["HavenCare Services", "Ten-1003"],
                subject: "Custom reminder times for medication rounds",
                summary:
                    "Approved request to let each tenant set its own reminder times for morning and evening rounds.",
                type: "APPROVED_ENHANCEMENT",
                status: "OPEN",
                sla: "ON_TRACK",
                due: 20 * HOUR + 30,
                escalated: -(3 * HOUR + 30),
            },
            {
                n: 1037,
                tenant: ["Bright Care", "Ten-1004"],
                subject: "Consent form shows the wrong organisation name",
                summary:
                    "New consent forms showed the platform name in place of the tenant's name.",
                type: "CONFIRMED_BUG",
                status: "RESOLVED",
                engineer: 1,
                sla: "MET",
                due: -5 * DAY,
                escalated: -6 * DAY,
                resolution:
                    "Consent forms take the name from the tenant profile again. Affected forms were reissued.",
            },
        ] satisfies EscalatedSeed[]
    ).map(escalatedTicket);

export const seedSupport = (): MockSupport => ({
    tickets: seedTickets(),
    escalated: seedEscalated(),
});
