import * as React from "react";

import type {
    NotificationTemplate,
    TemplateInput,
} from "@/features/notification-templates/types";

/*
 * STUB: notification templates until the `/sys/notification-templates`
 * endpoints can be used. Shapes follow the wire schemas and wording follows
 * the Figma (nodes 4604:122373 and 4604:122594). Replace this module with the
 * queries and mutations. Every page shares one store, so a change shows
 * everywhere until the page reloads.
 *
 * To see the empty screen (node 4604:122338), start the store with
 * EMPTY_TEMPLATES_STUB.
 */

const UPDATED = {
    updatedByName: "John Akinola", // STUB:
    updatedAt: "2026-12-22T08:15:00Z", // STUB:
};

const SIGN_OFF = "Thanks,\nThe CareConnect team"; // STUB:

export const TEMPLATES_STUB: readonly NotificationTemplate[] = [
    // STUB:
    {
        id: "stub-template-invitation",
        type: "INVITATION",
        name: "Invitation",
        subject: "You’re invited to join {{organization_name}}",
        body: `Hello,\n\n{{organization_name}} has invited you to join CareConnect. Open your invitation to set up your account.\n\n${SIGN_OFF}`,
        ...UPDATED,
    },
    {
        id: "stub-template-expiry",
        type: "SUBSCRIPTION_EXPIRY",
        name: "Subscription expiry",
        subject: "Your CareConnect subscription expires on {{renewal_date}}",
        body: `Hi {{organization_name}} team,\n\nYour CareConnect subscription expires on {{renewal_date}}. To avoid an interruption, renew your subscription before this date.\n\n${SIGN_OFF}`,
        ...UPDATED,
    },
    {
        id: "stub-template-suspension",
        type: "SUSPENSION",
        name: "Suspension",
        subject: "Access suspended for {{organization_name}}",
        body: `Hi {{organization_name}} team,\n\nYour access to CareConnect is suspended. Contact support to restore it.\n\n${SIGN_OFF}`,
        ...UPDATED,
    },
    {
        id: "stub-template-rate-change",
        type: "RATE_CHANGE",
        name: "Rate change",
        subject: "An update to rates for {{organization_name}}",
        body: `Hi {{organization_name}} team,\n\nYour subscription rates are changing. The new rates apply from your renewal on {{renewal_date}}.\n\n${SIGN_OFF}`,
        ...UPDATED,
    },
];

/** STUB: before any template is written. */
export const EMPTY_TEMPLATES_STUB: readonly NotificationTemplate[] = [];

let store: readonly NotificationTemplate[] = TEMPLATES_STUB; // STUB: or EMPTY_TEMPLATES_STUB
let created = 0; // STUB:
const listeners = new Set<() => void>(); // STUB:

/** STUB: replaces every template. Tests use it to start clean. */
export function setTemplatesStub(next: readonly NotificationTemplate[]) {
    store = next;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};
const read = () => store;

/** STUB: becomes the templates query, and the detail query for one. */
export function useTemplatesStub() {
    return React.useSyncExternalStore(subscribe, read, read);
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * STUB: becomes `POST /sys/notification-templates`, or
 * `PUT /sys/notification-templates/{id}` when `id` is given.
 */
export async function saveTemplateStub(
    id: string | null,
    input: TemplateInput,
    updatedByName: string | null,
) {
    await wait(600);
    const changes = {
        ...input,
        updatedByName,
        updatedAt: new Date().toISOString(),
    };
    setTemplatesStub(
        id
            ? store.map(t => (t.id === id ? { ...t, ...changes } : t))
            : [{ ...changes, id: `stub-template-new-${++created}` }, ...store],
    );
}
