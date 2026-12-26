"use client";

import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchiveIcon, PencilIcon, WalletIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import { RevenueSplitPreview } from "@/features/finance/components/deductions/RevenueSplitPreview";
import { DEDUCTION_STATUS } from "@/features/finance/components/deductions/deductionStatus";
import {
    findDeductionSet,
    type DeductionSet,
} from "@/features/finance/stubs/deductions";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Finance", href: "/finance", icon: WalletIcon },
    { label: "Deductions", href: "/finance/deductions" },
    { label: "Deduction details" },
];

/**
 * One staff type's deduction set (spec 0010): overview, the deductions in
 * the order they apply, the change history and a revenue split preview.
 * UI only.
 */
export function DeductionDetailScreen({ id }: { id: string }) {
    const initial = findDeductionSet(id); // STUB: becomes the deduction query
    if (!initial) notFound();
    return <DeductionDetail initial={initial} />;
}

function DeductionDetail({ initial }: { initial: DeductionSet }) {
    // STUB: the server's record after archiving, kept locally.
    const [set, setSet] = React.useState(initial);
    const [archiveOpen, setArchiveOpen] = React.useState(false);
    const archived = set.status === "ARCHIVED";

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={set.staffType}
                titleAddon={
                    <StatusBadge
                        status={set.status}
                        styles={DEDUCTION_STATUS}
                    />
                }
                description={set.notes}
                breadcrumb={BREADCRUMB}
                actions={
                    archived ? undefined : (
                        <Can permission="FINANCE.write">
                            <Button
                                variant="secondary"
                                size="lg"
                                onClick={() => setArchiveOpen(true)}
                            >
                                <ArchiveIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                                Archive
                            </Button>
                            <Link
                                href={`/finance/deductions/edit/${set.id}`}
                                className={buttonVariants({ size: "lg" })}
                            >
                                <PencilIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                                Edit
                            </Link>
                        </Can>
                    )
                }
            />

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Deduction overview">
                        <DetailGrid
                            columns={2}
                            items={[
                                { label: "Staff type", value: set.staffType },
                                {
                                    label: "Effective date",
                                    value: formatDate(set.effectiveFrom),
                                },
                                {
                                    label: "Configured by",
                                    value: set.lastModifiedBy.name,
                                },
                                {
                                    label: "Configured at",
                                    value: formatDateTime(set.updatedAt),
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Deductions in application order">
                        <SimpleTable
                            caption="Deductions in application order"
                            headers={[
                                "Sequence",
                                "Deductible Name",
                                "Percentage",
                            ]}
                            rows={set.rules.map((rule, index) => ({
                                key: `${rule.name}-${index}`,
                                cells: [
                                    String(index + 1),
                                    rule.name,
                                    `${rule.percent}%`,
                                ],
                            }))}
                        />
                    </SectionCard>

                    <SectionCard title="Deductions history">
                        <SimpleTable
                            caption="Deductions history"
                            headers={["Timestamp", "Change", "Changed by"]}
                            rows={set.history.map(entry => ({
                                key: `${entry.at}-${entry.change}`,
                                cells: [
                                    formatDateTime(entry.at),
                                    entry.change,
                                    entry.by,
                                ],
                            }))}
                        />
                    </SectionCard>
                </div>

                <RevenueSplitPreview rules={set.rules} />
            </div>

            <ConfirmDialog
                open={archiveOpen}
                onOpenChange={setArchiveOpen}
                tone="warning"
                title={`Archive ${set.staffType} deductions?`}
                description="New settlements for this staff type stop using these deductions. Settled earnings stay as they are."
                confirmLabel="Archive Deductions"
                onConfirm={async () => {
                    // STUB: becomes the archive deduction mutation.
                    await new Promise(resolve => setTimeout(resolve, 500));
                    setSet(current => ({ ...current, status: "ARCHIVED" }));
                    notify.success(
                        "Deductions archived",
                        `${set.staffType} deductions are archived.`,
                    );
                }}
            />
        </div>
    );
}

/** A plain bordered table for the short lists on this page. */
function SimpleTable({
    caption,
    headers,
    rows,
}: {
    caption: string;
    headers: readonly string[];
    rows: readonly { key: string; cells: readonly string[] }[];
}) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">{caption}</caption>
                <thead>
                    <tr className="text-muted-foreground border-border border-b text-xs">
                        {headers.map(header => (
                            <th
                                key={header}
                                scope="col"
                                className="py-3 pr-4 font-medium last:pr-0"
                            >
                                {header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(row => (
                        <tr
                            key={row.key}
                            className="border-border text-foreground border-b last:border-b-0"
                        >
                            {row.cells.map((cell, index) => (
                                <td key={index} className="py-5 pr-4 last:pr-0">
                                    {cell}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
