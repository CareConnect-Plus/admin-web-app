"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    HistoryCard,
    NOT_RECORDED,
    StateBadge,
    TextLink,
    when,
} from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { financeApi } from "@/features/finance/api/financeApi";
import {
    financeMutations,
    financeQueries,
} from "@/features/finance/api/financeQueries";
import {
    ResultWindow,
    SimpleTable,
    day,
    financeBreadcrumb,
    money,
    period,
} from "@/features/finance/components/FinanceKit";
import {
    EARNING_STATUS,
    FREQUENCY,
    PAYOUT_STATUS,
} from "@/features/finance/components/financeStatus";
import { bankText } from "@/features/finance/components/payouts/PayoutsScreen";
import { act } from "@/features/finance/lib/act";
import type { PayoutDetail, PayoutRow } from "@/features/finance/types";
import { wordOf } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import { notify } from "@/lib/notify";

const BREADCRUMB = financeBreadcrumb(
    { label: "Payouts", href: "/finance/payouts" },
    "Payout detail",
);

/**
 * One carer payout (spec 0010): the amount, the account it goes to, the visits
 * it pays and its history. A pending one can be recorded as sent or failed.
 */
export function PayoutDetailScreen({ id }: { id: string }) {
    const query = useQuery(financeQueries.payout(id));
    return (
        <RecordPage query={query} label="this payout">
            {detail => <Payout detail={detail} />}
        </RecordPage>
    );
}

function Payout({
    detail: { payout, visits, history },
}: {
    detail: PayoutDetail;
}) {
    const pending = payout.status === "PENDING";
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={payout.carerName || NOT_RECORDED}
                titleAddon={
                    <StateBadge styles={PAYOUT_STATUS} value={payout.status} />
                }
                description={payout.reference}
                breadcrumb={BREADCRUMB}
                actions={
                    pending && (
                        <Can permission="FINANCE.write">
                            <RecordResult payout={payout} />
                        </Can>
                    )
                }
            />

            {payout.status === "FAILED" && (
                <Alert tone="danger" title="This payout failed">
                    {`${payout.failureReason || "No reason was recorded."} Its visits go back to the next payout run.`}
                </Alert>
            )}

            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Payout information">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Payout amount",
                                    value: money(payout.amount),
                                },
                                {
                                    label: "Payout reference",
                                    value: payout.reference,
                                },
                                {
                                    label: "Payout schedule",
                                    value:
                                        wordOf(FREQUENCY, payout.frequency) ||
                                        NOT_RECORDED,
                                },
                                {
                                    label: "Visits paid",
                                    value: period(
                                        payout.periodStart,
                                        payout.periodEnd,
                                    ),
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard
                        title="Bank account details"
                        description="The carer adds their bank account in the app."
                    >
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Bank name",
                                    value: payout.bankName || NOT_RECORDED,
                                },
                                {
                                    label: "Account number",
                                    value: payout.accountMasked || NOT_RECORDED,
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Visits in this payout">
                        {visits.length === 0 ? (
                            <p className="text-muted-foreground text-sm">
                                No visits are in this payout now.
                            </p>
                        ) : (
                            <SimpleTable
                                label="Visits in this payout"
                                headers={[
                                    "Visit",
                                    "Date",
                                    "Status",
                                    "Net earnings",
                                ]}
                                numeric={[3]}
                                rows={visits.map((visit, index) => ({
                                    id: visit.visitId ?? String(index),
                                    cells: [
                                        visit.visitId ? (
                                            <TextLink
                                                key="visit"
                                                href={`/finance/settlements/${encodeURIComponent(visit.visitId)}`}
                                            >
                                                {visit.visitRef ||
                                                    "View settlement"}
                                            </TextLink>
                                        ) : (
                                            visit.visitRef || NOT_RECORDED
                                        ),
                                        day(visit.earnedAt),
                                        <StateBadge
                                            key="status"
                                            styles={EARNING_STATUS}
                                            value={visit.status}
                                        />,
                                        money(visit.net),
                                    ],
                                }))}
                            />
                        )}
                    </SectionCard>
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Transfer details">
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Created",
                                    value: when(payout.initiatedAt),
                                },
                                {
                                    label: "Processed",
                                    value: payout.processedAt
                                        ? when(payout.processedAt)
                                        : "Not processed yet",
                                },
                            ]}
                        />
                    </SectionCard>
                    <HistoryCard title="Activity log" history={history} />
                </div>
            </div>
        </div>
    );
}

/** Record how the transfer at the bank ended (AC-15). */
function RecordResult({ payout }: { payout: PayoutRow }) {
    const queryClient = useQueryClient();
    const recording = useMutation(
        financeMutations.recordPayout(queryClient, payout.id),
    );
    const [open, setOpen] = React.useState(false);
    const save = async (
        status: "PROCESSED" | "FAILED",
        failureReason?: string,
    ) => {
        const result = await act({
            queryClient,
            section: "payouts",
            id: payout.id,
            read: () => financeApi.payout(payout.id),
            allowed: now =>
                now.payout.status === "PENDING" &&
                now.payout.amount === payout.amount,
            send: () =>
                recording.mutateAsync({
                    status,
                    ...(failureReason ? { failureReason } : {}),
                }),
        });
        if (result === "saved")
            notify.success(
                status === "PROCESSED"
                    ? "Payout recorded as processed"
                    : "Payout recorded as failed",
                status === "PROCESSED"
                    ? `${payout.carerName || "The carer"} can now see it in the app.`
                    : "Its visits go back to the next payout run.",
            );
        return result;
    };
    return (
        <>
            <Button size="lg" onClick={() => setOpen(true)}>
                Record Result
            </Button>
            <ResultWindow
                open={open}
                onOpenChange={setOpen}
                title="Record payout result"
                description="Say what happened when you sent the money at the bank. You cannot change this later."
                done={{ value: "PROCESSED", label: "Processed" }}
                reasonHint="The carer will see this reason. The visits go back to the next payout run."
                onSave={save}
            >
                <DetailGrid
                    columns={2}
                    items={[
                        {
                            label: "Carer",
                            value: payout.carerName || NOT_RECORDED,
                        },
                        { label: "Amount", value: money(payout.amount) },
                        { label: "Bank account", value: bankText(payout) },
                    ]}
                />
            </ResultWindow>
        </>
    );
}
