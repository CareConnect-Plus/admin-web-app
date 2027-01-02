import type { Domain, Input, IsoDateTime, Schema } from "@/lib/api/types";

/*
 * Platform announcement domain types, from the `/sys/announcements` wire
 * schemas (spec 0026).
 */

/** A message from the platform to its tenants' admins. A draft may be part filled. */
export type Announcement = Domain<
    Schema<"Announcement">,
    | "body"
    | "delivery"
    | "audience"
    | "audienceLabel"
    | "scheduledFor"
    | "sentAt"
    | "organisationsReached"
    | "adminsReached"
    | "createdByName"
    | "createdByRole"
>;

/** The figures above the table. */
export type AnnouncementCounts = Domain<Schema<"AnnouncementCards">>;

export type AnnouncementStatus = Announcement["status"];
export type Delivery = NonNullable<Announcement["delivery"]>;
export type Audience = NonNullable<Announcement["audience"]>;

/**
 * What the compose form sends. The wire lists delivery and audience as
 * required, but a draft may not have them yet (spec 0026, to confirm).
 */
export type AnnouncementInput = Input<
    Schema<"AnnouncementInput">,
    {
        delivery: Delivery | null;
        audience: Audience | null;
        /** Plan codes for PLANS, organisation ids for TENANTS. */
        audienceIds: string[];
        action: "DRAFT" | "SEND" | "SCHEDULE";
        /** Only with SCHEDULE. */
        scheduledFor?: IsoDateTime;
    }
>;
