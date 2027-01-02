"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ArchiveIcon, PencilIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    HistoryCard,
    NOT_RECORDED,
    StateBadge,
    when,
} from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { financeApi } from "@/features/finance/api/financeApi";
import {
    financeMutations,
    financeQueries,
} from "@/features/finance/api/financeQueries";
import { RecordsOnlyNotice } from "@/features/finance/components/deductions/RecordsOnlyNotice";
import { RevenueSplitPreview } from "@/features/finance/components/deductions/RevenueSplitPreview";
import {
    SimpleTable,
    day,
    financeBreadcrumb,
} from "@/features/finance/components/FinanceKit";
import { DEDUCTION_STATUS } from "@/features/finance/components/financeStatus";
import { act, mustBeSaved } from "@/features/finance/lib/act";
import type { DeductionDetail, DeductionSet } from "@/features/finance/types";
import { Can } from "@/features/permissions/components/Can";
import { notify } from "@/lib/notify";

const BREADCRUMB = financeBreadcrumb(
    { label: "Deductions", href: "/finance/deductions" },
    "Deduction details",
);

/**
 * One staff type's deduction set (spec 0010): the deductions in the order they
 * apply, the history, and the API's preview of them.
 */
export function DeductionDetailScreen({ id }: { id: string }) {
    const query = useQuery(financeQueries.deduction(id));
    return (
        <RecordPage query={query} label="this deduction set">
            {detail => <Deduction detail={detail} />}
        </RecordPage>
    );
}

function Deduction({
    detail: { deduction, history },
}: {
    detail: DeductionDetail;
}) {
    const staffType = deduction.staffTypeName || NOT_RECORDED;
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={staffType}
                titleAddon={
                    <StateBadge
                        styles={DEDUCTION_STATUS}
                        value={deduction.status}
                    />
                }
                breadcrumb={BREADCRUMB}
                actions={
                    deduction.status !== "ARCHIVED" && (
                        <Can permission="FINANCE.write">
                            <ArchiveAction deduction={deduction} />
                            <Link
                                href={`/finance/deductions/edit/${encodeURIComponent(deduction.id)}`}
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
            <RecordsOnlyNotice />

            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Deduction overview">
                        <DetailGrid
                            columns={2}
                            items={[
                                { label: "Staff type", value: staffType },
                                {
                                    label: "Effective date",
                                    value: day(deduction.effectiveDate),
                                },
                                {
                                    label: "Configured by",
                                    value:
                                        deduction.modifiedByName ||
                                        NOT_RECORDED,
                                },
                                {
                                    label: "Configured at",
                                    value: when(
                                        deduction.updatedAt ??
                                            deduction.createdAt,
                                    ),
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Deductions in application order">
                        {deduction.entries.length === 0 ? (
                            <p className="text-muted-foreground text-sm">
                                Nothing recorded yet.
                            </p>
                        ) : (
                            <SimpleTable
                                label="Deductions in application order"
                                headers={[
                                    "Sequence",
                                    "Deductible Name",
                                    "Percentage",
                                ]}
                                rows={deduction.entries.map(
                                    ({ name, percent }, index) => ({
                                        id: String(index),
                                        cells: [
                                            index + 1,
                                            name || NOT_RECORDED,
                                            percent == null
                                                ? NOT_RECORDED
                                                : `${percent}%`,
                                        ],
                                    }),
                                )}
                            />
                        )}
                    </SectionCard>

                    <HistoryCard title="Deductions history" history={history} />
                </div>

                {/* ASSUMED: a POST, so it needs Write. */}
                <Can permission="FINANCE.write">
                    <RevenueSplitPreview entries={deduction.entries} />
                </Can>
            </div>
        </div>
    );
}

function ArchiveAction({
    deduction: { id, staffTypeName },
}: {
    deduction: DeductionSet;
}) {
    const queryClient = useQueryClient();
    const archiving = useMutation(
        financeMutations.archiveDeduction(queryClient, id),
    );
    const [open, setOpen] = React.useState(false);
    const archive = async () => {
        mustBeSaved(
            await act({
                queryClient,
                section: "deductions",
                id,
                read: () => financeApi.deduction(id),
                allowed: now => now.deduction.status !== "ARCHIVED",
                send: () => archiving.mutateAsync(),
            }),
        );
        notify.success(
            "Deductions archived",
            `${staffTypeName || "These"} deductions are archived.`,
        );
    };
    return (
        <>
            <Button variant="secondary" size="lg" onClick={() => setOpen(true)}>
                <ArchiveIcon data-icon="inline-start" aria-hidden="true" />
                Archive
            </Button>
            <ConfirmDialog
                open={open}
                onOpenChange={setOpen}
                tone="warning"
                title={`Archive ${staffTypeName ? `${staffTypeName} ` : "these "}deductions?`}
                description="You can still read them, but not change them. Carer pay stays the same."
                confirmLabel="Archive Deductions"
                onConfirm={archive}
            />
        </>
    );
}
