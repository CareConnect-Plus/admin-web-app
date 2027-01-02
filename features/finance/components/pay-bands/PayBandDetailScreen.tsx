"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArchiveIcon, PencilIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import {
    NOT_RECORDED,
    StateBadge,
    plural,
    when,
} from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { financeApi } from "@/features/finance/api/financeApi";
import {
    financeMutations,
    financeQueries,
} from "@/features/finance/api/financeQueries";
import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import {
    SimpleTable,
    day,
    financeBreadcrumb,
    money,
} from "@/features/finance/components/FinanceKit";
import { PAY_BAND_STATUS } from "@/features/finance/components/financeStatus";
import { EditPayBandDialog } from "@/features/finance/components/pay-bands/PayBandDialog";
import { act, mustBeSaved } from "@/features/finance/lib/act";
import { newestRates, rateState } from "@/features/finance/lib/payBands";
import type { PayBandDetail } from "@/features/finance/types";
import { Can } from "@/features/permissions/components/Can";
import { formatNumber } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = financeBreadcrumb(
    { label: "Pay bands", href: "/finance/pay-bands" },
    "Pay band detail",
);

const RATE_STATE: Record<ReturnType<typeof rateState>, StatusStyle> = {
    CURRENT: { label: "Current", tone: "success" },
    SCHEDULED: { label: "Scheduled", tone: "info" },
    SUPERSEDED: { label: "Superseded", tone: "neutral" },
};

/**
 * One pay band (spec 0010): its rate and staff types, the rate history, how
 * many staff are on it and how earnings use it.
 */
export function PayBandDetailScreen({ id }: { id: string }) {
    const query = useQuery(financeQueries.payBand(id));
    return (
        <RecordPage query={query} label="this pay band">
            {detail => <PayBand detail={detail} />}
        </RecordPage>
    );
}

function PayBand({ detail }: { detail: PayBandDetail }) {
    const { payBand, rateHistory, earningsPolicy } = detail;
    const types =
        payBand.staffTypes.map(({ name }) => name).join(" · ") || "None";

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={payBand.name}
                titleAddon={
                    <StateBadge
                        styles={PAY_BAND_STATUS}
                        value={payBand.status}
                    />
                }
                description={types}
                breadcrumb={BREADCRUMB}
                actions={
                    <Can permission="FINANCE.write">
                        <PayBandActions detail={detail} />
                    </Can>
                }
            />

            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Pay band overview">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Hourly rate (NGN)",
                                    value: money(payBand.hourlyRate),
                                },
                                {
                                    label: "Applicable staff types",
                                    value: types,
                                },
                                {
                                    label: "Effective date",
                                    value: day(payBand.effectiveDate),
                                },
                                {
                                    label: "Created by",
                                    value:
                                        payBand.createdByName || NOT_RECORDED,
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Rate history">
                        {rateHistory.length === 0 ? (
                            <p className="text-muted-foreground text-sm">
                                Nothing recorded yet.
                            </p>
                        ) : (
                            <SimpleTable
                                label="Rate history"
                                headers={[
                                    "Hourly Rate",
                                    "Effective Date",
                                    "Status",
                                    "Changed By",
                                    "Changed At",
                                ]}
                                rows={newestRates(rateHistory).map(
                                    (rate, index) => ({
                                        id: `${rate.effectiveDate}-${index}`,
                                        cells: [
                                            money(rate.hourlyRate),
                                            day(rate.effectiveDate),
                                            <StateBadge
                                                key="state"
                                                styles={RATE_STATE}
                                                value={rateState(rate)}
                                            />,
                                            rate.changedByName || NOT_RECORDED,
                                            when(rate.changedAt),
                                        ],
                                    }),
                                )}
                            />
                        )}
                    </SectionCard>
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Assigned staff">
                        <div className="flex flex-col gap-2">
                            <span className="text-foreground text-2xl font-bold tabular-nums">
                                {formatNumber(payBand.staffAssigned)}
                            </span>
                            <span className="text-subtle-foreground text-sm">
                                {payBand.staffAssigned === 1
                                    ? "carer assigned to this pay band"
                                    : "carers assigned to this pay band"}
                            </span>
                        </div>
                    </SectionCard>
                    {earningsPolicy && (
                        <SectionCard title="Earnings policy">
                            <p className="text-foreground text-sm whitespace-pre-line">
                                {earningsPolicy}
                            </p>
                        </SectionCard>
                    )}
                </div>
            </div>
        </div>
    );
}

/** An archived band shows neither button. An open form stays until it closes. */
function PayBandActions({ detail }: { detail: PayBandDetail }) {
    const { id, name, staffAssigned, status } = detail.payBand;
    const queryClient = useQueryClient();
    const archiving = useMutation(
        financeMutations.archivePayBand(queryClient, id),
    );
    const [editOpen, setEditOpen] = React.useState(false);
    const [archiveOpen, setArchiveOpen] = React.useState(false);

    const archive = async () => {
        mustBeSaved(
            await act<PayBandDetail & { history?: undefined }>({
                queryClient,
                section: "payBands",
                id,
                read: () => financeApi.payBand(id),
                allowed: now => now.payBand.status !== "ARCHIVED",
                send: () => archiving.mutateAsync(),
            }),
        );
        notify.success("Pay band archived", `${name} can no longer be chosen.`);
    };

    return (
        <>
            {status !== "ARCHIVED" && (
                <>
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
                    <Button size="lg" onClick={() => setEditOpen(true)}>
                        <PencilIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                        />
                        Edit
                    </Button>
                    <ConfirmDialog
                        open={archiveOpen}
                        onOpenChange={setArchiveOpen}
                        tone="warning"
                        title={`Archive ${name}?`}
                        description={`${staffAssigned > 0 ? `${plural(staffAssigned, "carer", "carers")} on this band keep its rate. ` : ""}It can no longer be chosen once it is archived.`}
                        confirmLabel="Archive Pay Band"
                        onConfirm={archive}
                    />
                </>
            )}
            <EditPayBandDialog
                open={editOpen}
                onOpenChange={setEditOpen}
                band={detail}
            />
        </>
    );
}
