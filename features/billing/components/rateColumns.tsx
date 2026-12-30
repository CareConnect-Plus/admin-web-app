import type * as React from "react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import { Badge } from "@/components/ui/badge";
import { RATE_STATUS } from "@/features/billing/rateStatus";
import type { PlanRate, RateStatus } from "@/features/billing/types";
import { formatDate, formatDateTime, formatPrice } from "@/lib/format";

/** 14px headers. With the table's borders, 42px makes the Figma's 44px header. */
export const CELL = "h-10.5 text-sm whitespace-nowrap";

/** The Figma sets these tables' cells at 16px. */
export function CellText({ children }: { children: React.ReactNode }) {
    return (
        <span className="block text-base leading-5.25 font-normal">
            {children}
        </span>
    );
}

/** A dash for a value the backend left out. */
export const missing = (
    <>
        <span aria-hidden="true">–</span>
        <span className="sr-only">Not available</span>
    </>
);

export const priceText = (value: number | null | undefined) =>
    value == null ? missing : formatPrice(value);

export const dateText = (value: string | null | undefined) =>
    value ? formatDate(value) : missing;

export function RateBadge({ status }: { status: RateStatus }) {
    const { label, tone } = RATE_STATUS[status];
    return (
        <Badge tone={tone} dot className="font-semibold">
            {label}
        </Badge>
    );
}

/** The six columns the rates table and the history table share. */
export const RATE_COLUMNS: DataTableColumn<PlanRate>[] = [
    {
        id: "monthlyFee",
        header: "Monthly Fee",
        cell: rate => <CellText>{priceText(rate.monthlyFee)}</CellText>,
        className: CELL,
    },
    {
        id: "annualFee",
        header: "Annual Fee",
        cell: rate => <CellText>{priceText(rate.annualFee)}</CellText>,
        className: CELL,
    },
    {
        id: "overagePerPatient",
        header: "Overage per Patient",
        cell: rate => <CellText>{priceText(rate.overagePerPatient)}</CellText>,
        className: CELL,
    },
    {
        id: "overagePerCarer",
        header: "Overage per Carer",
        cell: rate => <CellText>{priceText(rate.overagePerCarer)}</CellText>,
        className: CELL,
    },
    {
        id: "effectiveDate",
        header: "Effective Date",
        cell: rate => <CellText>{dateText(rate.effectiveDate)}</CellText>,
        className: CELL,
    },
    {
        id: "updatedBy",
        header: "Updated by",
        cell: rate => <CellText>{rate.updatedByName ?? missing}</CellText>,
        secondary: rate => (
            <span className="block leading-4.5">
                {rate.updatedAt ? formatDateTime(rate.updatedAt) : missing}
            </span>
        ),
        className: CELL,
    },
];
