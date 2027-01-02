import type { BadgeTone } from "@/components/ui/badge";
import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    CourseStatus,
    MaterialType,
    MatrixRow,
    MatrixStatus,
    TranscriptStatus,
} from "@/features/training/types";
import { formatPercent, humanizeEnum } from "@/lib/format";

export const COURSE_STATUS: Record<CourseStatus, StatusStyle> = {
    ACTIVE: { label: "Active", tone: "success" },
    DRAFT: { label: "Draft", tone: "warning" }, // the Figma's amber: it still needs publishing
    ARCHIVED: { label: "Archived", tone: "neutral" },
};

export const TRANSCRIPT_STATUS: Record<TranscriptStatus, StatusStyle> = {
    COMPLETED: { label: "Completed", tone: "success" },
    EXPIRING: { label: "Expiring", tone: "warning" },
    EXPIRED: { label: "Expired", tone: "danger" },
    OVERDUE: { label: "Overdue", tone: "danger" },
    IN_PROGRESS: { label: "In progress", tone: "info" },
    NOT_STARTED: { label: "Not started", tone: "neutral" },
};

const MATRIX_STATUS: Record<MatrixStatus, StatusStyle> = {
    COMPLIANT: { label: "Fully compliant", tone: "success" },
    OVERDUE: { label: "Overdue", tone: "danger" },
    EXPIRING: { label: "Expiring", tone: "warning" },
    IN_PROGRESS: { label: "In progress", tone: "info" },
};

export const MATERIAL_TYPES: Record<MaterialType, string> = {
    VIDEO: "Video",
    TEXT: "Reading",
};

/** A course's `contentTypes` is open text, so an unknown word still reads well. */
export const contentLabel = (type: string) =>
    Object.hasOwn(MATERIAL_TYPES, type)
        ? MATERIAL_TYPES[type as MaterialType]
        : humanizeEnum(type);

/** "A" for the first option, "B" for the second. */
export const optionLetter = (index: number) => String.fromCharCode(65 + index);

/**
 * ASSUMED: the API sends percentages as 0 to 100, as in Finance and Reports.
 * "85.7%", or "80%" when whole.
 */
export const percentText = (percent: number) =>
    formatPercent(percent / 100, Number.isInteger(percent) ? 0 : 1);

/** "1 Expiring" and "1 Overdue" from the counts, else the carer's status. */
export function complianceBadges({
    expiring,
    overdue,
    status,
}: Pick<MatrixRow, "expiring" | "overdue" | "status">): {
    label: string;
    tone: BadgeTone;
}[] {
    const counts = [
        { count: expiring, label: "Expiring", tone: "warning" as const },
        { count: overdue, label: "Overdue", tone: "danger" as const },
    ].filter(({ count }) => count > 0);
    if (counts.length > 0)
        return counts.map(({ count, label, tone }) => ({
            label: `${count} ${label}`,
            tone,
        }));
    return [
        MATRIX_STATUS[status] ?? {
            label: humanizeEnum(status),
            tone: "neutral",
        },
    ];
}
