import { NOT_RECORDED } from "@/features/clinical/components/ClinicalBits";
import { ROLE_LABEL } from "@/features/staff/rules";
import type {
    Payout,
    StaffDetail,
    StaffRow,
    StaffType,
} from "@/features/staff/types";
import { formatDate, humanizeEnum } from "@/lib/format";

/** Their name, else their email. */
export const staffName = ({ fullName, email }: StaffRow) =>
    fullName || email || NOT_RECORDED;

/** A role this app does not know still reads as words. */
export const roleLabel = (role: string | null | undefined) => {
    if (!role) return NOT_RECORDED;
    return role in ROLE_LABEL
        ? ROLE_LABEL[role as keyof typeof ROLE_LABEL]
        : humanizeEnum(role);
};

/** Carer only parts stay hidden for any other role, and for none. */
export const isCarer = ({ staff }: StaffDetail) => staff.role === "CARER";

/** The values a status action depends on (AC-5). */
export const sameStatus = (a: StaffDetail, b: StaffDetail) =>
    a.staff.status === b.staff.status &&
    (a.statusChange?.status ?? null) === (b.statusChange?.status ?? null) &&
    (a.statusChange?.effectiveOn ?? null) ===
        (b.statusChange?.effectiveOn ?? null) &&
    (a.statusChange?.scheduled ?? null) === (b.statusChange?.scheduled ?? null);

/** The values an invitation action depends on (AC-5). */
export const sameInvitation = (a: StaffDetail, b: StaffDetail) =>
    a.staff.status === b.staff.status &&
    (a.inviteExpiresAt ?? null) === (b.inviteExpiresAt ?? null);

/** The values Edit Staff can change (AC-6). */
const edited = ({ staff, supervisorId, startDate }: StaffDetail) =>
    JSON.stringify([
        staff.fullName ?? null,
        staff.staffTypeId ?? null,
        staff.payBandId ?? null,
        supervisorId ?? null,
        startDate ?? null,
    ]);
export const sameStaff = (a: StaffDetail, b: StaffDetail) =>
    edited(a) === edited(b);

/** The values Edit Staff Type can change (AC-6). Order does not count. */
const editedType = (type: StaffType) =>
    JSON.stringify([
        type.name,
        type.description ?? null,
        type.payBands.map(({ id }) => id).toSorted(),
        type.competencies.toSorted(),
    ]);
export const sameType = (a: StaffType, b: StaffType) =>
    editedType(a) === editedType(b);

/** Newest first, with the ones that have no date last. */
export const newestPayouts = (payouts: readonly Payout[]) =>
    payouts.toSorted((a, b) =>
        (b.initiatedAt ?? "").localeCompare(a.initiatedAt ?? ""),
    );

/** Each name once, whatever its capitals, in alphabetical order. */
export function distinctNames(names: readonly string[]) {
    const seen = new Map<string, string>();
    for (const name of names.map(text => text.trim())) {
        const key = name.toLowerCase();
        if (key && !seen.has(key)) seen.set(key, name);
    }
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

/** "1.2 MB", "340 KB". */
export function formatFileSize(bytes: number) {
    if (bytes < 1000) return `${bytes} B`;
    if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
    return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/** The visits list, showing one person's visits only. */
export const visitsPath = (id: string, tab?: "upcoming") =>
    `/visits?${tab ? `visits_tab=${tab}&` : ""}visits_carerId=${encodeURIComponent(id)}`;

/**
 * What to say after a status action. It uses only what the API answered, and
 * never claims that anyone was told about the visits, or can take them.
 */
export function statusMessage(now: StaffDetail): [string, string] {
    const { staff, statusChange, visitsToReassign } = now;
    const name = staffName(staff);
    if (statusChange?.scheduled) {
        const what =
            statusChange.status === "SUSPENDED" ? "suspension" : "deactivation";
        return [
            `${name}’s ${what} is scheduled`,
            statusChange.effectiveOn
                ? `It takes effect on ${formatDate(statusChange.effectiveOn)}.`
                : "Its date is not recorded.",
        ];
    }
    const visits =
        visitsToReassign === 1
            ? " 1 upcoming visit still needs another person."
            : visitsToReassign > 1
              ? ` ${visitsToReassign} upcoming visits still need another person.`
              : "";
    switch (staff.status) {
        case "SUSPENDED":
            return [`${name} is suspended`, `They cannot sign in.${visits}`];
        case "DEACTIVATED":
            return [
                `${name} is deactivated`,
                `They cannot sign in. This is permanent.${visits}`,
            ];
        case "ACTIVE":
            return [`${name} is active`, "They can sign in."];
        case "PENDING_VERIFICATION":
            return [
                `${name} is pending verification`,
                "They are waiting for an identity check.",
            ];
        default:
            return [
                `${name}’s status is now ${humanizeEnum(staff.status).toLowerCase()}`,
                "The page shows the newest record.",
            ];
    }
}
