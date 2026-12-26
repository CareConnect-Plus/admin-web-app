/*
 * STUB: support tickets until the support endpoints exist (spec 0016). Shapes
 * follow the Figma Support and Support Detail frames; replace this module with
 * the support queries.
 */

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "ESCALATED" | "RESOLVED";
export type EscalationLevel = "L1" | "L2" | "L3";
export type EscalationReason = "CONFIRMED_BUG" | "APPROVED_ENHANCEMENT";

export type IssueType =
    | "APP_ACCESS"
    | "VISIT_SCHEDULING"
    | "BUG_REPORT"
    | "TRAINING"
    | "CONSENT_PRIVACY"
    | "PAYMENTS";

/**
 * Where the ticket stands against its SLA. ASSUMED: the backend computes the
 * state and its window (spec 0016).
 */
export type TicketSla =
    | { state: "BREACHED"; minutes: number }
    | { state: "DUE"; minutes: number }
    | { state: "MET"; minutes: number }
    | { state: "PAUSED" }
    | { state: "FIX_READY" }
    | { state: "DEFLECTED" };

export type SupportAgent = { id: string; name: string };

export type TicketAuditEntry = {
    title: string;
    /** "Daniel Obi (Carer)", "System Bot", "SLA Monitor". */
    actor: string;
    /** ISO date and time. */
    at: string;
};

export type SupportTicket = {
    /** TCK-1044 */
    ref: string;
    subject: string;
    issueType: IssueType;
    raisedBy: { name: string; role: string };
    level: EscalationLevel;
    status: TicketStatus;
    /** Null while unassigned, and on L1 tickets the help docs deflected. */
    agent: SupportAgent | null;
    sla: TicketSla;
    /** ISO date and time. */
    slaDeadline: string;
    /** ISO date and time. */
    raisedAt: string;
    description: string;
    /** Newest first. */
    audit: TicketAuditEntry[];
    resolution: { note: string; by: string; at: string } | null;
};

export const ISSUE_TYPES: Record<IssueType, string> = {
    APP_ACCESS: "App access & PIN",
    VISIT_SCHEDULING: "Visit scheduling",
    BUG_REPORT: "Bug report",
    TRAINING: "Training & LMS",
    CONSENT_PRIVACY: "Consent & privacy",
    PAYMENTS: "Payments & wallet",
};

export const ESCALATION_LEVELS: Record<EscalationLevel, string> = {
    L1: "L1: Self-service",
    L2: "L2: Operations",
    L3: "L3: Platform",
};

export const ESCALATION_LEVEL_KEYS = Object.keys(
    ESCALATION_LEVELS,
) as EscalationLevel[];

export const ESCALATION_REASONS: Record<EscalationReason, string> = {
    CONFIRMED_BUG: "Confirmed bug",
    APPROVED_ENHANCEMENT: "Approved enhancement",
};

/** ASSUMED: "at risk" means due within this many minutes (spec 0016). */
export const AT_RISK_MINUTES = 30;

// STUB: the agents a ticket can be assigned to.
export const SUPPORT_AGENTS_STUB: SupportAgent[] = [
    { id: "agt-01", name: "Chidinma Eze" }, // STUB:
    { id: "agt-02", name: "Kemi Balogun" }, // STUB:
    { id: "agt-03", name: "Ifeanyi Okoro" }, // STUB:
    { id: "agt-04", name: "Halima Bello" }, // STUB:
];

/** STUB: becomes the signed in agent once auth carries their agent record. */
export const CURRENT_AGENT: SupportAgent = SUPPORT_AGENTS_STUB[0];

/** STUB: the Help Docs deflection figures, from the Figma card. */
export const DEFLECTION_STUB = { deflected: 17, total: 25 };

const daniel = { name: "Daniel Obi", role: "Carer" }; // STUB:

// STUB: twelve tickets, newest first. The first six are the Figma table rows;
// the older ones are resolved, so the metric cards match the Figma figures.
export const SUPPORT_TICKETS_STUB: SupportTicket[] = [
    {
        ref: "TCK-1044",
        subject: "Patient PIN signature screen freezes on offline sync",
        issueType: "APP_ACCESS",
        raisedBy: daniel,
        level: "L2",
        status: "OPEN",
        agent: null,
        sla: { state: "BREACHED", minutes: 80 },
        slaDeadline: "2026-12-17T13:18:00+01:00",
        raisedAt: "2026-12-15T13:10:00+01:00",
        description:
            'During evening domiciliary visit #VST-8912 in an area with weak mobile signal, tapping "Verify Patient PIN" hangs on a spinner and prevents checkout completion.',
        audit: [
            {
                title: "SLA Threshold Breached (2h window exceeded)",
                actor: "SLA Monitor",
                at: "2026-12-15T15:14:00+01:00",
            },
            {
                title: "Escalated to L2 Operations (Unresolved after L1 guidance)",
                actor: "Daniel Obi (Carer)",
                at: "2026-12-15T13:14:00+01:00",
            },
            {
                title: 'Served L1 article "Resetting Carer Offline 4-Digit PIN"',
                actor: "System Bot",
                at: "2026-12-15T13:12:00+01:00",
            },
            {
                title: "Raised ticket in mobile app (L1 Self-Service)",
                actor: "Daniel Obi (Carer)",
                at: "2026-12-15T13:10:00+01:00",
            },
        ],
        resolution: null,
    },
    {
        ref: "TCK-1043",
        subject: "Weekend visits missing from supervisor rota view",
        issueType: "VISIT_SCHEDULING",
        raisedBy: { name: "Tunde Adebayo", role: "Supervisor" },
        level: "L2",
        status: "IN_PROGRESS",
        agent: SUPPORT_AGENTS_STUB[0],
        sla: { state: "DUE", minutes: 28 },
        slaDeadline: "2026-12-16T11:40:00+01:00",
        raisedAt: "2026-12-16T09:05:00+01:00",
        description:
            "Visits scheduled for Saturday and Sunday do not appear in the supervisor rota view, although carers can see them in the mobile app.",
        audit: [
            {
                title: "Assigned to Chidinma Eze",
                actor: "Operations Lead",
                at: "2026-12-16T09:30:00+01:00",
            },
            {
                title: "Escalated to L2 Operations (Not covered by Help Docs)",
                actor: "Tunde Adebayo (Supervisor)",
                at: "2026-12-16T09:08:00+01:00",
            },
            {
                title: "Raised ticket in web portal (L1 Self-Service)",
                actor: "Tunde Adebayo (Supervisor)",
                at: "2026-12-16T09:05:00+01:00",
            },
        ],
        resolution: null,
    },
    {
        ref: "TCK-1042",
        subject: "Unable to submit visit notes",
        issueType: "BUG_REPORT",
        raisedBy: { name: "Gbemi Olatunde", role: "Carer" },
        level: "L3",
        status: "RESOLVED",
        agent: SUPPORT_AGENTS_STUB[0],
        sla: { state: "FIX_READY" },
        slaDeadline: "2026-12-14T16:00:00+01:00",
        raisedAt: "2026-12-14T08:20:00+01:00",
        description:
            "Tapping Submit on the visit notes screen returns a blank error, so the visit cannot be closed.",
        audit: [
            {
                title: "Resolved by Chidinma Eze",
                actor: "Chidinma Eze",
                at: "2026-12-15T10:02:00+01:00",
            },
            {
                title: "Platform fix released (v4.12.1)",
                actor: "Platform Team",
                at: "2026-12-15T09:40:00+01:00",
            },
            {
                title: "Escalated to L3 Platform (Confirmed bug)",
                actor: "Chidinma Eze",
                at: "2026-12-14T10:15:00+01:00",
            },
            {
                title: "Raised ticket in mobile app (L1 Self-Service)",
                actor: "Gbemi Olatunde (Carer)",
                at: "2026-12-14T08:20:00+01:00",
            },
        ],
        resolution: {
            note: "The issue was traced to disabled location permissions on the carer's device. The requester was guided through enabling location access and successfully checked in for the scheduled visit.",
            by: "Chidinma Eze",
            at: "2026-12-15T10:02:00+01:00",
        },
    },
    {
        ref: "TCK-1041",
        subject: "Course completion not syncing to competency record",
        issueType: "TRAINING",
        raisedBy: { name: "Mary Adekunle", role: "Carer" },
        level: "L3",
        status: "ESCALATED",
        agent: SUPPORT_AGENTS_STUB[0],
        sla: { state: "PAUSED" },
        slaDeadline: "2026-12-13T17:30:00+01:00",
        raisedAt: "2026-12-13T11:45:00+01:00",
        description:
            "The Manual Handling course shows as complete in the LMS, but the competency record still lists it as outstanding, which blocks new visit assignments.",
        audit: [
            {
                title: "Escalated to L3 Platform (Confirmed bug)",
                actor: "Chidinma Eze",
                at: "2026-12-13T14:20:00+01:00",
            },
            {
                title: "Assigned to Chidinma Eze",
                actor: "Operations Lead",
                at: "2026-12-13T12:05:00+01:00",
            },
            {
                title: "Raised ticket in mobile app (L1 Self-Service)",
                actor: "Mary Adekunle (Carer)",
                at: "2026-12-13T11:45:00+01:00",
            },
        ],
        resolution: null,
    },
    {
        ref: "TCK-1040",
        subject: "How do I withdraw consent for data sharing?",
        issueType: "CONSENT_PRIVACY",
        raisedBy: { name: "Sola Akinwale", role: "Patient" },
        level: "L1",
        status: "RESOLVED",
        agent: null,
        sla: { state: "DEFLECTED" },
        slaDeadline: "2026-12-12T18:00:00+01:00",
        raisedAt: "2026-12-12T16:02:00+01:00",
        description:
            "I would like to stop sharing my health data with my family portal account but cannot find the option.",
        audit: [
            {
                title: "Resolved by Help Docs (requester confirmed)",
                actor: "Sola Akinwale (Patient)",
                at: "2026-12-12T16:09:00+01:00",
            },
            {
                title: 'Served L1 article "Managing your consent settings"',
                actor: "System Bot",
                at: "2026-12-12T16:03:00+01:00",
            },
            {
                title: "Raised ticket in patient app (L1 Self-Service)",
                actor: "Sola Akinwale (Patient)",
                at: "2026-12-12T16:02:00+01:00",
            },
        ],
        resolution: {
            note: "Deflected at L1: the requester followed the Managing your consent settings article and confirmed the change.",
            by: "System Bot",
            at: "2026-12-12T16:09:00+01:00",
        },
    },
    {
        ref: "TCK-1039",
        subject: "Family member cannot see consent history",
        issueType: "CONSENT_PRIVACY",
        raisedBy: { name: "Ibrahim Musa", role: "Patient" },
        level: "L2",
        status: "RESOLVED",
        agent: SUPPORT_AGENTS_STUB[1],
        sla: { state: "MET", minutes: 38 },
        slaDeadline: "2026-12-11T15:00:00+01:00",
        raisedAt: "2026-12-11T12:30:00+01:00",
        description:
            "My daughter has family portal access but the consent history tab is empty for her.",
        audit: [
            {
                title: "Resolved by Kemi Balogun",
                actor: "Kemi Balogun",
                at: "2026-12-11T13:08:00+01:00",
            },
            {
                title: "Assigned to Kemi Balogun",
                actor: "Operations Lead",
                at: "2026-12-11T12:40:00+01:00",
            },
            {
                title: "Raised ticket in patient app (L1 Self-Service)",
                actor: "Ibrahim Musa (Patient)",
                at: "2026-12-11T12:30:00+01:00",
            },
        ],
        resolution: {
            note: "The family member's portal access was granted before consent sharing was switched on. Re-linking the account restored the consent history tab.",
            by: "Kemi Balogun",
            at: "2026-12-11T13:08:00+01:00",
        },
    },
    resolvedTicket({
        ref: "TCK-1038",
        subject: "Wallet balance not updated after payout",
        issueType: "PAYMENTS",
        raisedBy: { name: "Bisi Ogunleye", role: "Carer" },
        agent: SUPPORT_AGENTS_STUB[2],
        metMinutes: 52,
        raisedAt: "2026-12-10T10:15:00+01:00",
    }),
    resolvedTicket({
        ref: "TCK-1037",
        subject: "Reset my app PIN",
        issueType: "APP_ACCESS",
        raisedBy: { name: "Emeka Nnadi", role: "Carer" },
        agent: null,
        metMinutes: null,
        raisedAt: "2026-12-09T19:40:00+01:00",
    }),
    resolvedTicket({
        ref: "TCK-1036",
        subject: "Visit shows wrong patient address",
        issueType: "VISIT_SCHEDULING",
        raisedBy: { name: "Funke Adeyemi", role: "Supervisor" },
        agent: SUPPORT_AGENTS_STUB[3],
        metMinutes: 74,
        raisedAt: "2026-12-08T08:55:00+01:00",
    }),
    resolvedTicket({
        ref: "TCK-1035",
        subject: "Where do I find my training certificates?",
        issueType: "TRAINING",
        raisedBy: { name: "Grace Eke", role: "Carer" },
        agent: null,
        metMinutes: null,
        raisedAt: "2026-12-07T14:22:00+01:00",
    }),
    resolvedTicket({
        ref: "TCK-1034",
        subject: "Payout delayed past the usual date",
        issueType: "PAYMENTS",
        raisedBy: { name: "Yusuf Danjuma", role: "Carer" },
        agent: SUPPORT_AGENTS_STUB[1],
        metMinutes: 45,
        raisedAt: "2026-12-05T11:10:00+01:00",
    }),
    resolvedTicket({
        ref: "TCK-1033",
        subject: "Update the emergency contact on my profile",
        issueType: "CONSENT_PRIVACY",
        raisedBy: { name: "Ngozi Uche", role: "Patient" },
        agent: null,
        metMinutes: null,
        raisedAt: "2026-12-04T09:30:00+01:00",
    }),
];

/**
 * An older resolved ticket: L2 with an agent and a met SLA, or L1 deflected
 * by the Help Docs when no agent is given.
 */
function resolvedTicket({
    ref,
    subject,
    issueType,
    raisedBy,
    agent,
    metMinutes,
    raisedAt,
}: {
    ref: string;
    subject: string;
    issueType: IssueType;
    raisedBy: { name: string; role: string };
    agent: SupportAgent | null;
    metMinutes: number | null;
    raisedAt: string;
}): SupportTicket {
    const requester = `${raisedBy.name} (${raisedBy.role})`;
    const raised = new Date(raisedAt).getTime();
    const later = (minutes: number) =>
        new Date(raised + minutes * 60_000).toISOString();
    const raisedEntry = {
        title: "Raised ticket in mobile app (L1 Self-Service)",
        actor: requester,
        at: raisedAt,
    };

    if (agent === null || metMinutes === null) {
        return {
            ref,
            subject,
            issueType,
            raisedBy,
            level: "L1",
            status: "RESOLVED",
            agent: null,
            sla: { state: "DEFLECTED" },
            slaDeadline: later(120),
            raisedAt,
            description: subject,
            audit: [
                {
                    title: "Resolved by Help Docs (requester confirmed)",
                    actor: requester,
                    at: later(6),
                },
                raisedEntry,
            ],
            resolution: {
                note: "Deflected at L1: the requester confirmed the Help Docs article answered the question.",
                by: "System Bot",
                at: later(6),
            },
        };
    }

    return {
        ref,
        subject,
        issueType,
        raisedBy,
        level: "L2",
        status: "RESOLVED",
        agent,
        sla: { state: "MET", minutes: metMinutes },
        slaDeadline: later(120),
        raisedAt,
        description: subject,
        audit: [
            {
                title: `Resolved by ${agent.name}`,
                actor: agent.name,
                at: later(metMinutes),
            },
            {
                title: `Assigned to ${agent.name}`,
                actor: "Operations Lead",
                at: later(10),
            },
            raisedEntry,
        ],
        resolution: {
            note: `${subject}: fixed and confirmed with the requester.`,
            by: agent.name,
            at: later(metMinutes),
        },
    };
}

export const findTicket = (ref: string) =>
    SUPPORT_TICKETS_STUB.find(ticket => ticket.ref === ref);
