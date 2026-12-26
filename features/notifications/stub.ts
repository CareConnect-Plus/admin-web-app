/*
 * Placeholder notifications for the header panel. How alerts are delivered
 * (feature 17, realtime updates) is not decided yet, so every item below is a
 * stub. Replace this file with the alert feed once that spec lands.
 */

import { toIsoDate } from "@/lib/format";

export type NotificationCategory =
    "ALERT" | "VISIT" | "EARNINGS" | "SHIFT" | "SYSTEM";

export type NotificationIcon = "alert" | "calendar" | "wallet" | "training";

export type AdminNotification = {
    id: string;
    category: NotificationCategory;
    icon: NotificationIcon;
    /** Shows the icon in the danger tone. */
    urgent: boolean;
    title: string;
    body: string;
    /** When it happened (ISO). */
    createdAt: string;
    read: boolean;
    /** A link to the source record, such as "View alert". */
    action?: { label: string; href: string };
};

const DAY = 24 * 60 * 60 * 1000;

function at(daysAgo: number, time: string, now: number) {
    return new Date(
        `${toIsoDate(now - daysAgo * DAY)}T${time}:00+01:00`,
    ).toISOString();
}

/** Built relative to `now`, so the Today and Yesterday groups always fill. */
export function notificationsStub(now = Date.now()): AdminNotification[] {
    return [
        {
            id: "n-1", // STUB:
            category: "ALERT",
            icon: "alert",
            urgent: true,
            title: "EWS/NEWS2 threshold breach for Sola Akinwale (Score 7)", // STUB:
            body: "Latest biometric submission calculated NEWS2 Score 7 (RR:24, SpO2:92%, Pulse:114). Patient has been pinned to the top of the clinical dashboard.", // STUB:
            createdAt: at(0, "10:42", now), // STUB:
            read: false,
            action: { label: "View alert", href: "/escalations" }, // STUB: the alert's own page
        },
        {
            id: "n-2", // STUB:
            category: "ALERT",
            icon: "calendar",
            urgent: false,
            title: "Drug interaction flag in eMAR", // STUB:
            body: "Major interaction detected between Warfarin 5mg and Clarithromycin 500mg during visit VIS-4120. Dose completion is blocked awaiting clinician acknowledgement.", // STUB:
            createdAt: at(0, "09:30", now), // STUB:
            read: false,
            action: { label: "View alert", href: "/emar" }, // STUB: the alert's own page
        },
        {
            id: "n-3", // STUB:
            category: "EARNINGS",
            icon: "wallet",
            urgent: false,
            title: "Settlement processed", // STUB:
            body: "Your settlement of ₦85,000 has been processed successfully.", // STUB:
            createdAt: at(0, "08:15", now), // STUB:
            read: true,
        },
        {
            id: "n-4", // STUB:
            category: "SYSTEM",
            icon: "training",
            urgent: false,
            title: "Training reminder", // STUB:
            body: "Your Basic Patient Care training is due soon. Complete it before the deadline.", // STUB:
            createdAt: at(1, "13:03", now), // STUB:
            read: false,
        },
        {
            id: "n-5", // STUB:
            category: "VISIT",
            icon: "calendar",
            urgent: false,
            title: "Upcoming visit reminder", // STUB:
            body: "You have a scheduled visit with James Okoro tomorrow at 8:00 AM.", // STUB:
            createdAt: at(1, "12:30", now), // STUB:
            read: false,
        },
        {
            id: "n-6", // STUB:
            category: "SHIFT",
            icon: "calendar",
            urgent: false,
            title: "Shift canceled", // STUB:
            body: "Your scheduled visit with James Okoro tomorrow at 8:00 AM has been canceled.", // STUB:
            createdAt: at(1, "10:03", now), // STUB:
            read: false,
        },
    ];
}
