"use client";

import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FlagIcon, WalletIcon } from "lucide-react";

import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    AmountRow,
    AuditList,
    MoneyOrDash,
    NotYet,
    StatusBadge,
    formatDeduction,
} from "@/features/finance/components/FinanceBits";
import { ProposedBreakdownSheet } from "@/features/finance/components/settlements/ProposedBreakdownSheet";
import { SETTLEMENT_STATUS } from "@/features/finance/components/settlements/settlementStatus";
import {
    RESOLUTION_NOTE_MAX,
    useResolveSettlementController,
} from "@/features/finance/hooks/useResolveSettlementController";
import {
    ACTIVE_PAY_BANDS,
    findPayBand,
} from "@/features/finance/stubs/payBands";
import {
    findSettlement,
    type Settlement,
    type SettlementStatus,
} from "@/features/finance/stubs/settlements";
import { Can } from "@/features/permissions/components/Can";
import { formatDateTime, formatDuration, formatMoney } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Finance", href: "/finance", icon: WalletIcon },
    { label: "Earnings settlement", href: "/finance/settlements" },
    { label: "Earnings settlement detail" },
];

/**
 * One settlement (spec 0010): earnings, deductions, wallet reconciliation,
 * settlement details and audit history, in the state Figma draws for each
 * status. Pending can be flagged for dispute; failed can be resolved with a
 * pay band and retried. UI only: changes live in this page's state.
 */
export function SettlementDetailScreen({ visitRef }: { visitRef: string }) {
    const initial = findSettlement(visitRef); // STUB: becomes the settlement query
    if (!initial) notFound();
    return <SettlementDetail initial={initial} />;
}

function SettlementDetail({ initial }: { initial: Settlement }) {
    // STUB: the server's record after a dispute or retry, kept locally.
    const [settlement, setSettlement] = React.useState(initial);
    const [disputeOpen, setDisputeOpen] = React.useState(false);
    const s = settlement;

    const setStatus = (status: SettlementStatus) =>
        setSettlement(current => ({ ...current, status }));

    const onResolved = (payBandId: string) => {
        const band = findPayBand(payBandId);
        setSettlement(current => ({
            ...current,
            status: "SETTLED",
            payBand: band?.name ?? current.payBand,
            failure: null,
            settledAt: new Date().toISOString(),
            walletAfter: current.walletBefore + (current.net ?? 0),
            walletTxn: current.visitRef.replace("VIS", "WLT"),
        }));
    };

    const audit = [
        ...(s.status === "SETTLED" && s.net !== null && s.walletTxn
            ? [
                  {
                      title: "Wallet credited",
                      detail: `${formatMoney(s.net)} · ${s.walletTxn}`,
                      at: formatDateTime(s.settledAt ?? s.calculatedAt),
                  },
              ]
            : []),
        ...(s.status === "DISPUTED"
            ? [
                  {
                      title: "Flagged for dispute",
                      detail: "Payout paused until the dispute is resolved",
                      at: formatDateTime(s.calculatedAt),
                  },
              ]
            : []),
        ...(s.gross !== null && s.net !== null
            ? [
                  {
                      title: "Calculation recorded",
                      detail: `${formatMoney(s.gross)} gross · ${formatMoney(s.net)} net · ${s.deductions?.length ?? 0} deductions applied`,
                      at: formatDateTime(s.calculatedAt),
                  },
              ]
            : []),
    ];

    const failed = s.status === "FAILED";

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={s.visitRef}
                titleAddon={
                    <StatusBadge status={s.status} styles={SETTLEMENT_STATUS} />
                }
                description={`${s.carer.name} · ${s.carer.role}`}
                breadcrumb={BREADCRUMB}
                actions={
                    s.status === "PENDING" ? (
                        <Can permission="FINANCE.write">
                            <Button
                                size="lg"
                                onClick={() => setDisputeOpen(true)}
                            >
                                <FlagIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                                Flag for Dispute
                            </Button>
                        </Can>
                    ) : s.status === "DISPUTED" ? (
                        // STUB: the carer wallet page is not designed yet; People holds carers.
                        <Link
                            href="/users"
                            className={buttonVariants({ size: "lg" })}
                        >
                            <WalletIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            View Carer Wallet
                        </Link>
                    ) : undefined
                }
            />

            {s.failure && (
                <Alert tone="danger" title={s.failure.title}>
                    {s.failure.body}
                </Alert>
            )}
            {s.status === "DISPUTED" && s.net !== null && (
                <Alert
                    tone="warning"
                    title={`Payout paused · ${formatMoney(s.net)} on hold`}
                >
                    The carer sees this settlement as On hold. The amount cannot
                    be paid out until the dispute is resolved.
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Earnings breakdown">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Actual elapsed",
                                    value: formatDuration(s.actualMinutes),
                                },
                                {
                                    label: "Subscription limit",
                                    value: formatDuration(s.limitMinutes),
                                },
                                {
                                    label: "Payable time",
                                    value: formatDuration(s.payableMinutes),
                                },
                                {
                                    label: "Earning per hour",
                                    value:
                                        s.hourlyRate === null ? (
                                            <NotYet label="No rate" />
                                        ) : (
                                            `${formatMoney(s.hourlyRate)} per hour`
                                        ),
                                },
                                {
                                    label: "Gross earnings",
                                    value: (
                                        <MoneyOrDash
                                            value={s.gross}
                                            label="Not calculated"
                                        />
                                    ),
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Deductions">
                        {s.deductions === null ? (
                            <p className="text-muted-foreground text-sm">
                                Deductions are applied once earnings are
                                calculated.
                            </p>
                        ) : (
                            <DetailGrid
                                columns={2}
                                items={s.deductions.map(d => ({
                                    label: `${d.name} (${d.percent}%)`,
                                    value: formatDeduction(d.amount),
                                }))}
                            />
                        )}
                        <hr className="border-border" />
                        <AmountRow
                            label="Net earnings"
                            hint="Credited to carer wallet"
                            amount={
                                <MoneyOrDash
                                    value={s.net}
                                    label="Not calculated"
                                />
                            }
                            emphasis
                        />
                    </SectionCard>

                    <SectionCard title="Wallet reconciliation">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Wallet balance before settlement",
                                    value: formatMoney(s.walletBefore),
                                },
                                {
                                    label: "Expected wallet credit",
                                    value: (
                                        <MoneyOrDash
                                            value={s.net}
                                            label="Not calculated"
                                        />
                                    ),
                                },
                                {
                                    label: "Wallet balance after settlement",
                                    value: (
                                        <MoneyOrDash
                                            value={s.walletAfter}
                                            label="Not settled"
                                        />
                                    ),
                                },
                                {
                                    label: "Wallet transaction",
                                    value:
                                        s.status === "DISPUTED"
                                            ? "On hold · Not credited"
                                            : (s.walletTxn ?? (
                                                  <NotYet label="Not credited" />
                                              )),
                                },
                            ]}
                        />
                    </SectionCard>

                    {failed && (
                        <Can permission="FINANCE.write">
                            <ResolveSettlementCard
                                settlement={s}
                                onResolved={onResolved}
                            />
                        </Can>
                    )}
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Settlement details">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Pay band",
                                    value: s.payBand ?? (
                                        <span className="text-danger">
                                            Not assigned
                                        </span>
                                    ),
                                },
                                {
                                    label: "Hourly rate",
                                    value:
                                        s.hourlyRate === null ? (
                                            <NotYet label="No rate" />
                                        ) : (
                                            `${formatMoney(s.hourlyRate)} / h`
                                        ),
                                },
                            ]}
                        />
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Visit closed",
                                    value: formatDateTime(s.visitClosedAt),
                                },
                                {
                                    label: "Patient PIN",
                                    value: s.patientPinCaptured
                                        ? "Captured at visit close"
                                        : "Not captured",
                                },
                            ]}
                        />
                        <hr className="border-border" />
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Settlement timestamp",
                                    value: s.settledAt ? (
                                        formatDateTime(s.settledAt)
                                    ) : failed ? (
                                        "Not settled"
                                    ) : (
                                        <NotYet label="Not settled" />
                                    ),
                                },
                                ...(s.status === "SETTLED" ||
                                s.status === "DISPUTED"
                                    ? []
                                    : [
                                          {
                                              label: "Wallet transaction",
                                              value: failed ? (
                                                  "Not credited"
                                              ) : (
                                                  <NotYet label="Not credited" />
                                              ),
                                          },
                                      ]),
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Settlement audit history">
                        {audit.length > 0 ? (
                            <AuditList items={audit} />
                        ) : (
                            <p className="text-muted-foreground text-sm">
                                No activity recorded yet.
                            </p>
                        )}
                    </SectionCard>
                </div>
            </div>

            <ConfirmDialog
                open={disputeOpen}
                onOpenChange={setDisputeOpen}
                tone="warning"
                title="Flag settlement for dispute?"
                description={
                    <div className="flex flex-col gap-4">
                        <p>
                            {`Confirm that you want to flag ${s.carer.name}’s settlement for ${s.visitRef}.`}
                        </p>
                        {s.net !== null && (
                            <div className="border-warning-border bg-warning-tint rounded-md border px-3 py-2.5">
                                <p className="text-foreground font-semibold">
                                    {`${formatMoney(s.net)} payout will be paused`}
                                </p>
                                <p className="text-subtle-foreground">
                                    The carer will see this settlement as On
                                    hold in their wallet until the dispute is
                                    resolved.
                                </p>
                            </div>
                        )}
                    </div>
                }
                confirmLabel="Flag & Pause Payout"
                onConfirm={async () => {
                    // STUB: becomes the flag dispute mutation.
                    await new Promise(resolve => setTimeout(resolve, 400));
                    setStatus("DISPUTED");
                    notify.success(
                        "Settlement flagged for dispute",
                        `${s.carer.name}’s payout for ${s.visitRef} is on hold.`,
                    );
                }}
            />
        </div>
    );
}

function ResolveSettlementCard({
    settlement,
    onResolved,
}: {
    settlement: Settlement;
    onResolved: (payBandId: string) => void;
}) {
    const { formik, isLoading } = useResolveSettlementController(
        settlement.visitRef,
        onResolved,
    );
    const [previewOpen, setPreviewOpen] = React.useState(false);
    const band = formik.values.payBandId
        ? findPayBand(formik.values.payBandId)
        : null;

    const preview = async () => {
        await formik.setFieldTouched("payBandId", true, true);
        if (formik.values.payBandId) setPreviewOpen(true);
    };

    return (
        <SectionCard
            title="Resolve settlement"
            description="Choose a valid employee pay band for the visit, then preview the recalculated earnings."
        >
            <Form formik={formik} className="flex flex-col gap-5">
                <SelectField
                    label="Pay Band"
                    placeholder="Select pay band"
                    required
                    options={ACTIVE_PAY_BANDS.map(b => ({
                        value: b.id,
                        label: `${b.name} · ${formatMoney(b.hourlyRate)} / h`,
                    }))}
                    field={formik.getFieldProps("payBandId")}
                    meta={formik.getFieldMeta("payBandId")}
                    helpers={formik.getFieldHelpers("payBandId")}
                />
                <TextareaField
                    label="Resolution note"
                    placeholder="Enter the resolution details and explain how the settlement issue was resolved."
                    required
                    rows={4}
                    maxLength={RESOLUTION_NOTE_MAX}
                    field={formik.getFieldProps("note")}
                    meta={formik.getFieldMeta("note")}
                />
                <div className="flex flex-wrap justify-end gap-3">
                    <Button variant="secondary" onClick={preview}>
                        Preview calculation
                    </Button>
                    <SubmitButton formik={formik} loading={isLoading}>
                        Retry settlement
                    </SubmitButton>
                </div>
            </Form>
            <ProposedBreakdownSheet
                open={previewOpen}
                onOpenChange={setPreviewOpen}
                settlement={settlement}
                band={band}
            />
        </SectionCard>
    );
}
