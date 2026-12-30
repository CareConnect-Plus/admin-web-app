import * as React from "react";

import type {
    Engineer,
    EscalatedTicket,
    EscalatedTicketDetail,
    TicketActivity,
} from "@/features/escalations/types";

/*
 * STUB: escalated tickets until the `/sys/support` endpoints can be used
 * (spec 0027). Shapes follow the wire schemas and values follow the Figma
 * (nodes 4604:121441 and 4604:121583). Replace this module with the queries
 * and mutations. The list and the detail page share one store, so a change on
 * one shows on the other until the page reloads.
 *
 * To see the empty screen (node 4604:121535), start the store with `[]` at
 * the bottom.
 */

// STUB: times count from page load, so "2h 15m" over the deadline stays true.
const LOADED_AT = Date.now();
const HOUR = 60;
const DAY = 24 * HOUR;
/** STUB: an ISO time this many minutes from page load. */
const at = (minutes: number) =>
    new Date(LOADED_AT + minutes * 60_000).toISOString();

export const ENGINEERS_STUB: readonly Engineer[] = [
    { id: "stub-eng-01", name: "Chidinma Eze" }, // STUB:
    { id: "stub-eng-02", name: "Kemi Balogun" }, // STUB:
    { id: "stub-eng-03", name: "Ifeanyi Okoro" }, // STUB:
    { id: "stub-eng-04", name: "Halima Bello" }, // STUB:
];

const [CHIDINMA, KEMI] = ENGINEERS_STUB; // STUB:

type Seed = {
    number: number;
    tenant: readonly [name: string, slug: string];
    subject: string;
    summary: string;
    type: NonNullable<EscalatedTicket["escalationType"]>;
    status: EscalatedTicket["status"];
    engineer?: Engineer;
    sla: NonNullable<EscalatedTicket["slaStatus"]>;
    /** Minutes from page load; negative is in the past. */
    due: number;
    escalated: number;
    resolution?: string;
};

function detail(seed: Seed): EscalatedTicketDetail {
    const id = `stub-tck-${seed.number}`; // STUB:
    let entry = 0;
    const log = (
        minutes: number,
        event: string,
        actorName: string,
    ): TicketActivity => ({
        id: `${id}-${(entry += 1)}`,
        event,
        note: null,
        actorName,
        at: at(minutes),
    });
    const engineer = seed.engineer ?? null;
    const started = seed.status === "OPEN" ? null : seed.escalated + 40;
    const resolved = seed.resolution ? seed.due - HOUR : null;

    return {
        ticket: {
            id,
            reference: `TCK-${seed.number}`,
            tenantName: seed.tenant[0],
            tenantSlug: seed.tenant[1],
            subject: seed.subject,
            escalationType: seed.type,
            engineerId: engineer?.id ?? null,
            engineerName: engineer?.name ?? null,
            status: seed.status,
            slaDueAt: at(seed.due),
            slaStatus: seed.sla,
            escalatedAt: at(seed.escalated),
        },
        description: null,
        summary: seed.summary,
        escalatedByName: "L2 Support Desk", // STUB:
        startedAt: started === null ? null : at(started),
        resolvedAt: resolved === null ? null : at(resolved),
        resolution: seed.resolution ?? null,
        // prettier-ignore
        history: [ // STUB:
            ...(resolved === null ? [] : [log(resolved, "Ticket resolved", engineer?.name ?? "Platform team")]),
            ...(seed.sla === "BREACHED" ? [log(seed.due, "SLA Threshold Breached (L3 window exceeded)", "SLA Monitor")] : []),
            ...(started === null ? [] : [log(started, "Progress started", engineer?.name ?? "Platform team")]),
            log(seed.escalated, "Escalated to L3 Platform", "L2 Support Desk"),
            log(seed.escalated - 2 * HOUR, "Escalated to L2 Operations (Unresolved after L1 guidance)", "Daniel Obi (Carer)"),
            log(seed.escalated - 2 * HOUR - 4, "Raised ticket in mobile app (L1 Self-Service)", "Daniel Obi (Carer)"),
        ],
    };
}

// STUB: newest first. The first six are the Figma's table rows; the last two
// bring the figures to the Figma's 5 unresolved and 3 resolved.
export const ESCALATED_TICKETS_STUB: readonly EscalatedTicketDetail[] = [
    {
        number: 1044,
        tenant: ["Lagos HomeCare Specialists", "Ten-1001"],
        subject: "eMAR signature PDF export fails on Android tablet browsers",
        summary:
            "Multiple care coordinators reported a 500 error when exporting signed eMAR shift PDFs during inspection reviews.",
        type: "CONFIRMED_BUG",
        status: "IN_PROGRESS",
        engineer: CHIDINMA,
        sla: "BREACHED",
        due: -(2 * HOUR + 15),
        escalated: -(26 * HOUR + 15),
    } as const,
    {
        number: 1043,
        tenant: ["Abuja Nursing Group", "Ten-1002"],
        subject: "Weekend visits missing from supervisor rota view",
        summary:
            "Supervisors cannot see Saturday and Sunday visits in the weekly rota, although carers still receive them in the app.",
        type: "CONFIRMED_BUG",
        status: "OPEN",
        engineer: CHIDINMA,
        sla: "BREACHED",
        due: -48,
        escalated: -(24 * HOUR + 48),
    } as const,
    {
        number: 1042,
        tenant: ["HavenCare Services", "Ten-1003"],
        subject: "Bulk export for signed visit notes",
        summary:
            "The tenant needs to export signed visit notes for many patients at once before each inspection.",
        type: "APPROVED_ENHANCEMENT",
        status: "IN_PROGRESS",
        engineer: CHIDINMA,
        sla: "AT_RISK",
        due: 2 * HOUR + 35,
        escalated: -(21 * HOUR + 25),
    } as const,
    {
        number: 1041,
        tenant: ["Bright Care", "Ten-1004"],
        subject: "Patient PIN signature screen freezes on offline sync",
        summary:
            "Verifying a patient PIN without mobile signal hangs on a spinner and stops the carer from completing checkout.",
        type: "CONFIRMED_BUG",
        status: "OPEN",
        sla: "ON_TRACK",
        due: 14 * HOUR + 10,
        escalated: -(9 * HOUR + 50),
    } as const,
    {
        number: 1040,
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
    } as const,
    {
        number: 1039,
        tenant: ["Hope Specialist Care", "Ten-1006"],
        subject: "Payslip download returns an empty file",
        summary:
            "Carers who opened their October payslip in the app received an empty PDF.",
        type: "CONFIRMED_BUG",
        status: "RESOLVED",
        engineer: KEMI,
        sla: "MET",
        due: -3 * DAY,
        escalated: -4 * DAY,
        resolution:
            "The payslip service was sending the file before it finished writing. Fixed and released.",
    } as const,
    {
        number: 1038,
        tenant: ["HavenCare Services", "Ten-1003"],
        subject: "Custom reminder times for medication rounds",
        summary:
            "Approved request to let each tenant set its own reminder times for morning and evening rounds.",
        type: "APPROVED_ENHANCEMENT",
        status: "OPEN",
        sla: "ON_TRACK",
        due: 20 * HOUR + 30,
        escalated: -(3 * HOUR + 30),
    } as const,
    {
        number: 1037,
        tenant: ["Bright Care", "Ten-1004"],
        subject: "Consent form shows the wrong organisation name",
        summary:
            "New consent forms showed the platform name in place of the tenant's name.",
        type: "CONFIRMED_BUG",
        status: "RESOLVED",
        engineer: KEMI,
        sla: "MET",
        due: -5 * DAY,
        escalated: -6 * DAY,
        resolution:
            "Consent forms take the name from the tenant profile again. Affected forms were reissued.",
    } as const,
].map(detail);

let store: readonly EscalatedTicketDetail[] = ESCALATED_TICKETS_STUB; // STUB: or []
const listeners = new Set<() => void>(); // STUB:

/** STUB: replaces every ticket. Tests use it to start clean. */
export function setEscalatedTicketsStub(
    next: readonly EscalatedTicketDetail[],
) {
    store = next;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};
const read = () => store;

/** STUB: becomes the L3 tickets query, and the detail query for one ticket. */
export function useEscalatedTicketsStub() {
    return React.useSyncExternalStore(subscribe, read, read);
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** STUB: changes one ticket and puts the entry at the top of its audit log. */
async function change(
    id: string,
    by: Engineer,
    event: string,
    note: string | null,
    update: (
        detail: EscalatedTicketDetail,
        now: string,
    ) => Partial<Omit<EscalatedTicketDetail, "ticket">> & {
        ticket: Partial<EscalatedTicket>;
    },
) {
    await wait(500);
    const now = new Date().toISOString();
    setEscalatedTicketsStub(
        store.map(detail => {
            if (detail.ticket.id !== id) return detail;
            const next = update(detail, now);
            return {
                ...detail,
                ...next,
                ticket: { ...detail.ticket, ...next.ticket },
                history: [
                    {
                        id: `${id}-${detail.history.length + 1}`,
                        event,
                        note,
                        actorName: by.name,
                        at: now,
                    },
                    ...detail.history,
                ],
            };
        }),
    );
}

/** STUB: becomes `POST /sys/support/tickets/{id}/start`. */
export function startTicketStub(id: string, by: Engineer) {
    return change(id, by, "Progress started", null, ({ ticket }, now) => ({
        startedAt: now,
        ticket: {
            status: "IN_PROGRESS",
            // ASSUMED: starting a ticket nobody holds assigns it to you.
            engineerId: ticket.engineerId ?? by.id,
            engineerName: ticket.engineerName ?? by.name,
        },
    }));
}

/** STUB: becomes `POST /sys/support/tickets/{id}/assign`. */
export function assignTicketStub(
    id: string,
    by: Engineer,
    engineer: Engineer,
    note: string | null,
) {
    return change(id, by, `Assigned to ${engineer.name}`, note, () => ({
        ticket: { engineerId: engineer.id, engineerName: engineer.name },
    }));
}

/** STUB: becomes `POST /sys/support/tickets/{id}/resolve`. */
export function resolveTicketStub(id: string, by: Engineer, note: string) {
    return change(id, by, "Ticket resolved", null, ({ ticket }, now) => ({
        resolvedAt: now,
        resolution: note,
        ticket: {
            status: "RESOLVED",
            slaStatus:
                ticket.slaDueAt && ticket.slaDueAt < now ? "MISSED" : "MET",
        },
    }));
}
