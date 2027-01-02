import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * Staff Management's domain types (spec 0012), built from the wire types in
 * `lib/api/openapi.json`. Keys the API may leave empty are `| null`. It may
 * also leave them out, so check for both.
 */

/** Every key of `T` but the ones always sent. */
type Others<T, Sent extends keyof T> = Exclude<keyof T, Sent>;

/** One line of a person's or a staff type's history. */
export type Activity = Domain<Schema<"Activity">, "note" | "actorName">;

// --- Staff ---

export type StaffRow = Domain<
    Schema<"StaffRow">,
    Others<Schema<"StaffRow">, "id" | "status">
>;
export const STAFF_STATUSES = [
    "ACTIVE",
    "PENDING_VERIFICATION",
    "INVITED",
    "SUSPENDED",
    "DEACTIVATED",
] as const satisfies readonly StaffRow["status"][];
export type StaffStatus = StaffRow["status"];
export const STAFF_ROLES = [
    "CARER",
    "SUPERVISOR",
] as const satisfies readonly StaffRow["role"][];
export type StaffRole = (typeof STAFF_ROLES)[number];

/** `scheduled` is true while its date has not come yet. */
export type StatusChange = Domain<
    Schema<"StatusChange">,
    Others<Schema<"StatusChange">, "status" | "scheduled">
>;
export type StaffDetail = Domain<
    Schema<"StaffDetail">,
    Others<
        Schema<"StaffDetail">,
        "visitsToReassign" | "staff" | "statusChange"
    >,
    { staff: StaffRow; statusChange: StatusChange | null }
>;
export type StaffSummary = Domain<Schema<"StaffSummary">>;
export type StaffCreated = Domain<
    Schema<"StaffCreated">,
    "inviteExpiresAt" | "devInviteLink",
    { staff: StaffDetail | null }
>;
/** What the app keeps of `StaffCreated`. The dev link never goes further. */
export type Invitation = {
    id: string | null;
    emailSent: boolean;
    inviteExpiresAt: string | null;
};
export type StaffInput = Input<Schema<"StaffInput">>;
export type StaffStatusInput = Input<Schema<"StaffStatusInput">>;

// --- Tabs ---

export type Competency = Domain<
    Schema<"Competency">,
    Others<Schema<"Competency">, "id" | "title" | "status" | "required">
>;
export type Certificate = Domain<
    Schema<"Certificate">,
    Others<Schema<"Certificate">, "id" | "title" | "type" | "expired">
>;
export type Payout = Domain<
    Schema<"Payout">,
    Others<Schema<"Payout">, "id" | "reference" | "status">
>;
export type Bank = Domain<Schema<"Bank">, Others<Schema<"Bank">, "status">>;
export type Wallet = Domain<
    Schema<"Wallet">,
    Others<Schema<"Wallet">, "payouts" | "bank">,
    /** No bank until the carer adds an account in the app. */
    { bank: Bank | null; payouts: Payout[] }
>;
export const PAYOUT_FREQUENCIES = [
    "DAILY",
    "WEEKLY",
    "MONTHLY",
] as const satisfies readonly Bank["payoutFrequency"][];
export type PayoutFrequency = (typeof PAYOUT_FREQUENCIES)[number];

// --- Staff types ---

export type BandRef = Domain<Schema<"BandRef">, "hourlyRate">;
export type StaffType = Domain<
    Schema<"StaffType">,
    "description" | "createdByName" | "updatedAt",
    { payBands: BandRef[] }
>;
export type StaffTypeStatus = StaffType["status"];
export type StaffTypeSummary = Domain<Schema<"StaffTypeSummary">>;
export type StaffTypeInput = Input<Schema<"StaffTypeInput">>;
