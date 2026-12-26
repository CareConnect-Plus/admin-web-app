"use client";

import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
    CardRow,
    RecordCard,
    ToneText,
    plural,
} from "@/features/clinical/components/ClinicalBits";
import { SAFEGUARDING_STATUS } from "@/features/communication/components/communicationStatus";
import {
    SAFEGUARDING_NOW,
    SAFEGUARDING_STUB,
    SAFEGUARDING_THRESHOLD_HOURS,
    SOURCE_LABEL,
    isOverdueFlag,
    overdueDays,
    type SafeguardingFlag,
} from "@/features/communication/stubs/safeguarding";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { ChatIcon } from "@/features/shell/icons";
import { formatDate, formatTime } from "@/lib/format";

// The Figma tab order: All, Open, Resolved, Under review.
const TABS: FinanceTab<SafeguardingFlag>[] = [
    { value: "all", label: "All" },
    { value: "open", label: "Open", match: f => f.status === "OPEN" },
    {
        value: "resolved",
        label: "Resolved",
        match: f => f.status === "RESOLVED",
    },
    {
        value: "review",
        label: "Under review",
        match: f => f.status === "UNDER_REVIEW",
    },
];

export const flagHref = (f: SafeguardingFlag) =>
    `/communication/safeguarding/${encodeURIComponent(f.ref)}`;

/**
 * Safeguarding Logs (spec 0015): the 48 hour warning, status totals, and
 * every flag as a card that opens its detail. UI only.
 */
export function SafeguardingScreen({
    flags = SAFEGUARDING_STUB, // STUB: becomes the flags query
    now = SAFEGUARDING_NOW, // STUB: becomes Date.now()
}: {
    flags?: readonly SafeguardingFlag[];
    now?: string;
}) {
    const count = (status: SafeguardingFlag["status"]) =>
        flags.filter(f => f.status === status).length;
    const overdue = flags.filter(f => isOverdueFlag(f, now));

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Safeguarding Logs"
                description="Review concerns from incidents, messages and visit notes in one shared management view."
            />

            {overdue.length > 0 && (
                <Alert
                    tone="warning"
                    title={`${plural(overdue.length, "unresolved flag", "unresolved flags")} exceeded the ${SAFEGUARDING_THRESHOLD_HOURS}-hour threshold`}
                />
            )}

            <MetricGroup className="lg:grid-cols-4">
                <MetricCard
                    label="Total flags"
                    value={flags.length}
                    hint="All safeguarding flags recorded"
                />
                <MetricCard
                    label="Open"
                    value={count("OPEN")}
                    hint="Flags awaiting review"
                />
                <MetricCard
                    label="Under review"
                    value={count("UNDER_REVIEW")}
                    hint="Flags currently being investigated"
                />
                <MetricCard
                    label="Resolved"
                    value={count("RESOLVED")}
                    hint="Flags with documented resolution"
                />
            </MetricGroup>

            <FinanceTable
                label="Safeguarding flags"
                prefix="flags"
                tabs={TABS}
                rows={flags}
                pageSize={6}
                getRowId={f => f.ref}
                getRowHref={flagHref}
                getDate={f => f.raisedAt}
                dateLabel="Date flagged"
                renderCard={f => <FlagCard flag={f} now={now} />}
                empty={{
                    icon: ChatIcon,
                    title: "No safeguarding flags yet",
                    text: "Safeguarding concerns raised from incidents, messages and visit notes will appear here for review and follow-up.",
                }}
            />
        </div>
    );
}

/** One flag card; the whole card opens the flag. */
function FlagCard({ flag: f, now }: { flag: SafeguardingFlag; now: string }) {
    const overdue = isOverdueFlag(f, now);
    return (
        <RecordCard
            href={flagHref(f)}
            label={`${f.patient.name}, ${f.ref}, ${SAFEGUARDING_STATUS[f.status].label}`}
        >
            <span className="flex items-center justify-between gap-3">
                <CardStatus status={f.status} />
                <span className="text-foreground text-sm font-semibold">
                    {f.ref}
                </span>
            </span>
            <span className="flex flex-col gap-2">
                <span className="flex items-center justify-between gap-3">
                    <span className="text-foreground truncate text-lg font-bold">
                        {f.patient.name}
                    </span>
                    {overdue && (
                        <Badge tone="warning" className="shrink-0">
                            {`Overdue ${plural(overdueDays(f, now), "day", "days")}`}
                        </Badge>
                    )}
                </span>
                <span className="text-subtle-foreground text-sm">
                    {`Patient · ${f.patient.code}`}
                </span>
            </span>
            <span className="flex flex-col gap-3">
                <CardRow label={SOURCE_LABEL[f.source.kind]}>
                    {f.source.ref}
                </CardRow>
                <span className="flex flex-col gap-2 text-sm">
                    <span className="text-subtle-foreground flex items-center justify-between gap-4">
                        <span>Date &amp; Time</span>
                        <span>Flagged by</span>
                    </span>
                    <span className="text-foreground flex items-center justify-between gap-4 font-medium">
                        <span>
                            {`${formatDate(f.raisedAt)} · ${formatTime(f.raisedAt)}`}
                        </span>
                        <span className="flex min-w-0 items-center gap-2">
                            <Avatar
                                name={f.raisedBy.name}
                                src={f.raisedBy.avatarUrl}
                                size="xs"
                                decorative
                            />
                            <span className="truncate">{f.raisedBy.name}</span>
                        </span>
                    </span>
                </span>
            </span>
        </RecordCard>
    );
}

/** The Figma card status: a dot and the word in its tone, with no pill. */
function CardStatus({ status }: { status: SafeguardingFlag["status"] }) {
    const style = SAFEGUARDING_STATUS[status];
    return (
        <span className="flex items-center gap-1.5 text-xs font-medium">
            <ToneText tone={style.tone}>
                <span className="flex items-center gap-1.5">
                    <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-current"
                    />
                    {style.label}
                </span>
            </ToneText>
        </span>
    );
}
