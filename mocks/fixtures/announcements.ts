import type { Announcement } from "@/features/announcements/types";
import type { NotificationTemplate } from "@/features/notification-templates/types";
import { mockTenantId } from "@/mocks/fixtures/tenants";

/*
 * STUB: the announcements and templates the mock `announcements` group starts
 * with (spec 0026). Rows and wording follow the Figma (nodes 4604:122092,
 * 4604:121948, 4604:122373 and 4604:122594).
 */

const AMINA = ["Amina Okafor", "Platform owner"] as const; // STUB:
const CHINEDU = ["Chinedu Eze", "Operations admin"] as const; // STUB:

function announcement(
    number: number,
    [createdByName, createdByRole]: readonly [string, string],
    fields: Pick<Announcement, "title" | "status" | "createdAt"> &
        Partial<Announcement>,
): Announcement {
    const { audience = "ALL", audienceIds = [] } = fields;
    return {
        id: `stub-announcement-${number}`,
        reference: `ANN-${number}`,
        body: null,
        delivery: "BOTH",
        scheduledFor: null,
        sentAt: null,
        organisationsReached: null,
        adminsReached: null,
        createdByName,
        createdByRole,
        ...fields,
        audience,
        audienceIds,
        audienceLabel: null, // The handler writes it, as the server does.
    };
}

const ANNOUNCEMENTS: readonly Announcement[] = [
    // STUB:
    announcement(106, AMINA, {
        title: "Scheduled Maintenance: Database Migration (Jan 5)",
        body: "We will perform a routine database migration on Jan 05 2027 between 01:00 UTC and 02:30 UTC (02:00 – 03:30 WAT). Tenant portals will be in read-only mode during this window.",
        status: "SCHEDULED",
        scheduledFor: "2027-01-05T13:00:00Z",
        createdAt: "2026-12-28T15:42:00Z",
    }),
    announcement(105, CHINEDU, {
        title: "NDPR 2026 Compliance Policy Update",
        body: "Our data protection policy now reflects the 2026 NDPR guidance. Please review the changes with your team.",
        status: "SENT",
        sentAt: "2026-12-28T11:18:00Z",
        organisationsReached: 24,
        adminsReached: 1052,
        createdAt: "2026-12-28T11:18:00Z",
    }),
    announcement(104, ["Esther Taiwo", "Operations admin"], {
        title: "New Feature: AI-Assisted Rota Scheduling",
        body: "Enterprise tenants can now build a weekly rota with suggested carers for each visit.",
        audience: "PLANS",
        audienceIds: ["ENTERPRISE"],
        delivery: "IN_APP",
        status: "SENT",
        sentAt: "2026-12-27T16:05:00Z",
        createdAt: "2026-12-27T16:05:00Z",
    }),
    announcement(103, AMINA, {
        title: "eMAR Offline Sync Patch v4.2",
        body: "This patch fixes medication records that were slow to sync after a carer came back online.",
        audience: "TENANTS",
        audienceIds: [mockTenantId(1005), mockTenantId(1002)],
        delivery: "EMAIL",
        status: "SENT",
        sentAt: "2026-12-26T09:30:00Z",
        organisationsReached: 2,
        adminsReached: 0,
        createdAt: "2026-12-26T09:30:00Z",
    }),
    announcement(102, ["Dr. Zainab Musa", "Operations admin"], {
        title: "Upcoming Billing Portal Upgrade",
        body: "The billing portal gets a new look this month. Your invoices and payment details stay the same.",
        audience: "PLANS",
        audienceIds: ["STARTER"],
        status: "SCHEDULED",
        scheduledFor: "2027-01-12T08:00:00Z",
        createdAt: "2026-12-24T14:12:00Z",
    }),
    announcement(101, CHINEDU, {
        title: "Q1 Platform Roadmap Webinar Invite",
        body: "Join us for a look at what we are building in the first quarter.",
        audience: "PLANS",
        audienceIds: ["PROFESSIONAL"],
        delivery: "EMAIL",
        status: "DRAFT",
        createdAt: "2026-12-19T10:04:00Z",
    }),
];

/** Newest first, as the page shows them. */
export const seedAnnouncements = (): Announcement[] => [...ANNOUNCEMENTS];

const UPDATED = {
    updatedByName: "John Akinola", // STUB:
    updatedAt: "2026-12-22T08:15:00Z", // STUB:
};

const SIGN_OFF = "Thanks,\nThe CareConnect team"; // STUB:

const TEMPLATES: readonly NotificationTemplate[] = [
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

export const seedTemplates = (): NotificationTemplate[] => [...TEMPLATES];
