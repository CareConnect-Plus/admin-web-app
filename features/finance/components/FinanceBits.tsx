"use client";

import * as React from "react";
import { DownloadIcon } from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A status's words and tone. Keyed by the wire value in each area's stub. */
export type StatusStyle = { label: string; tone: BadgeTone };

/** A status badge with its dot, as on every finance table and title. */
export function StatusBadge<S extends string>({
    status,
    styles,
    size = "sm",
    dot = true,
}: {
    status: S;
    styles: Record<S, StatusStyle>;
    size?: "sm" | "md";
    /** Off on the Payouts cards, as in the Figma. */
    dot?: boolean;
}) {
    const style = styles[status];
    return (
        <Badge tone={style.tone} size={size} dot={dot}>
            {style.label}
        </Badge>
    );
}

/** "−₦240.00": an amount taken off. Uses the minus sign, not a hyphen. */
export function formatDeduction(amount: number) {
    return `−${formatMoney(Math.abs(amount))}`;
}

/** "–" for a value that does not exist yet, read as `label` by screen readers. */
export function NotYet({ label = "Not available" }: { label?: string }) {
    return (
        <>
            <span aria-hidden="true">–</span>
            <span className="sr-only">{label}</span>
        </>
    );
}

/** A money value, or the dash when it is not known yet. */
export function MoneyOrDash({
    value,
    label,
}: {
    value: number | null;
    label?: string;
}) {
    return value === null ? <NotYet label={label} /> : formatMoney(value);
}

/** Avatar beside a name and a muted second line, as in the carer columns. */
export function PersonCell({
    name,
    detail,
    avatarUrl,
}: {
    name: string;
    detail?: string;
    avatarUrl?: string | null;
}) {
    return (
        <span className="flex items-center gap-3">
            <Avatar name={name} src={avatarUrl ?? null} size="md" decorative />
            <span className="flex min-w-0 flex-col">
                <span className="text-foreground whitespace-nowrap">
                    {name}
                </span>
                {detail && (
                    <span className="text-muted-foreground whitespace-nowrap">
                        {detail}
                    </span>
                )}
            </span>
        </span>
    );
}

/** The orange "Export CSV" button in a finance page header. */
export function ExportButton({
    onExport,
    label = "Export CSV",
    variant = "primary",
}: {
    onExport: () => void;
    label?: string;
    /** Secondary inside a table toolbar, as in the Figma lists. */
    variant?: "primary" | "secondary";
}) {
    return (
        <Button size="lg" variant={variant} onClick={onExport}>
            <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            {label}
        </Button>
    );
}

/**
 * A label and amount on one line, the amount at the right: the "Net
 * earnings" row and the totals in breakdowns.
 */
export function AmountRow({
    label,
    hint,
    amount,
    emphasis = false,
    className,
}: {
    label: string;
    hint?: string;
    amount: React.ReactNode;
    emphasis?: boolean;
    className?: string;
}) {
    return (
        <div
            className={cn("flex items-center justify-between gap-4", className)}
        >
            <div className="flex min-w-0 flex-col">
                <span className="text-foreground text-base font-semibold">
                    {label}
                </span>
                {hint && (
                    <span className="text-muted-foreground text-sm">
                        {hint}
                    </span>
                )}
            </div>
            <span
                className={cn(
                    "text-foreground shrink-0 font-semibold tabular-nums",
                    emphasis ? "text-2xl" : "text-base",
                )}
            >
                {amount}
            </span>
        </div>
    );
}

/** A timeline of audit entries: title, detail line, then the time. */
export function AuditList({
    items,
}: {
    items: readonly { title: string; detail?: string; at: string }[];
}) {
    return (
        <ol className="flex flex-col gap-5">
            {items.map(item => (
                <li
                    key={`${item.title}-${item.at}`}
                    className="flex flex-col gap-0.5"
                >
                    <span className="text-foreground text-base font-semibold">
                        {item.title}
                    </span>
                    {item.detail && (
                        <span className="text-muted-foreground text-sm">
                            {item.detail}
                        </span>
                    )}
                    <span className="text-muted-foreground text-sm">
                        {item.at}
                    </span>
                </li>
            ))}
        </ol>
    );
}

/** "1–31 Oct 2026" inside one month, else "28 Oct 2026 – 3 Nov 2026". */
export function formatPeriod(start: string, end: string) {
    const from = formatDate(start);
    const to = formatDate(end);
    const [fromDay, ...fromRest] = from.split(" ");
    if (fromRest.join(" ") === to.split(" ").slice(1).join(" ")) {
        return `${fromDay}–${to}`;
    }
    return `${from} – ${to}`;
}
