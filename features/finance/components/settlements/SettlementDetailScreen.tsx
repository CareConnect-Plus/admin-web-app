"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FlagIcon } from "lucide-react";

import { Form } from "@/components/form/form";
import { RadioGroupField } from "@/components/form/radio-group-field";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    HistoryCard,
    LabelledBlock,
    NOT_RECORDED,
    NoteBlock,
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
import { AmountRow } from "@/features/finance/components/FinanceBits";
import {
    PatientName,
    ReasonWindow,
    VisitName,
    financeBreadcrumb,
    money,
    takenOff,
} from "@/features/finance/components/FinanceKit";
import {
    DISPUTE_SOURCE,
    EARNING_STATUS,
    FAILURE_REASON,
    PAYOUT_STATUS,
} from "@/features/finance/components/financeStatus";
import { ProposedBreakdownSheet } from "@/features/finance/components/settlements/ProposedBreakdownSheet";
import {
    useRecalculateController,
    useResolveDisputeController,
} from "@/features/finance/hooks/useSettlementControllers";
import { act } from "@/features/finance/lib/act";
import { REASON } from "@/features/finance/rules";
import type {
    Dispute,
    EarningDetail,
    RecalculateInput,
    ResolveInput,
} from "@/features/finance/types";
import { styleOf } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import { pickersQueries } from "@/features/pickers/api/pickersQueries";
import { formatDuration, humanizeEnum } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = financeBreadcrumb(
    { label: "Earnings settlement", href: "/finance/settlements" },
    "Earnings settlement detail",
);

/** Known words, else the API's own word made readable. */
const wordFor = <Key extends string>(
    words: Record<Key, string>,
    value: string | null,
) => (value ? (words[value as Key] ?? humanizeEnum(value)) : NOT_RECORDED);

/* What each action needs, checked again just before it is sent. */
const canFlag = ({ earning, payoutId }: EarningDetail) =>
    earning.status === "PENDING" && !payoutId;
const canResolve = ({ earning }: EarningDetail) =>
    earning.status === "DISPUTED";
const canRecalculate = (detail: EarningDetail) =>
    canFlag(detail) && detail.earning.payBandMissing;

/**
 * What one visit pays (spec 0010): its time, rate and deductions, the payout
 * it is in, and its history. A pending visit can be flagged or recalculated,
 * and a disputed one resolved.
 */
export function SettlementDetailScreen({ visitId }: { visitId: string }) {
    const query = useQuery(financeQueries.settlement(visitId));
    return (
        <RecordPage query={query} label="this settlement">
            {detail => <Settlement id={visitId} detail={detail} />}
        </RecordPage>
    );
}

type ActionProps = { id: string; detail: EarningDetail };

function Settlement({ id, detail }: ActionProps) {
    const { earning, dispute, history } = detail;
    const failed = earning.status === "FAILED";

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={earning.visitRef || NOT_RECORDED}
                titleAddon={
                    <StateBadge
                        styles={EARNING_STATUS}
                        value={earning.status}
                    />
                }
                description={[earning.carerName, earning.staffTypeName]
                    .filter(Boolean)
                    .join(" · ")}
                breadcrumb={BREADCRUMB}
                actions={
                    canFlag(detail) && (
                        <Can permission="FINANCE.write">
                            <FlagAction id={id} detail={detail} />
                        </Can>
                    )
                }
            />

            {failed && (
                <Alert
                    tone="danger"
                    title="This visit does not qualify for pay"
                >
                    {wordFor(FAILURE_REASON, earning.failureReason)}
                </Alert>
            )}
            {canResolve(detail) && (
                <Alert
                    tone="warning"
                    title={`Payout paused · ${money(dispute?.amountOnHold ?? earning.net)} on hold`}
                >
                    The amount cannot be paid out until the dispute is resolved.
                </Alert>
            )}
            {canRecalculate(detail) && (
                <Alert tone="warning" title="No pay band">
                    No pay band. The default rate was used.
                </Alert>
            )}

            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Earnings breakdown">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Actual elapsed",
                                    value: formatDuration(
                                        earning.actualMinutes,
                                    ),
                                },
                                {
                                    label: "Subscription limit",
                                    value: formatDuration(earning.capMinutes),
                                },
                                {
                                    label: "Payable time",
                                    value: `${formatDuration(earning.payableMinutes)}${earning.capped ? " · Capped" : ""}`,
                                },
                                {
                                    label: "Earning per hour",
                                    value: money(earning.hourlyRate),
                                },
                                {
                                    label: "Gross earnings",
                                    value: money(earning.gross),
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Deductions">
                        {earning.deductions.length === 0 ? (
                            <p className="text-muted-foreground text-sm">
                                No deductions.
                            </p>
                        ) : (
                            <DetailGrid
                                columns={2}
                                items={earning.deductions.map(
                                    ({ name, amount }) => ({
                                        label: name,
                                        value: takenOff(amount),
                                    }),
                                )}
                            />
                        )}
                        <hr className="border-border" />
                        <AmountRow
                            label="Net earnings"
                            hint={
                                failed
                                    ? "Not paid to the carer"
                                    : "What the carer is paid"
                            }
                            amount={money(earning.net)}
                            emphasis
                        />
                    </SectionCard>

                    {dispute && <DisputeCard dispute={dispute} />}
                    {canResolve(detail) && (
                        <Can permission="FINANCE.write">
                            <ResolveCard id={id} detail={detail} />
                        </Can>
                    )}
                    {canRecalculate(detail) && (
                        <Can permission="FINANCE.write">
                            <RecalculateCard id={id} detail={detail} />
                        </Can>
                    )}
                </div>

                <div className="flex flex-col gap-6">
                    <PayoutCard detail={detail} />
                    <SectionCard title="Settlement details">
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Pay band",
                                    value: earning.payBandMissing
                                        ? "No pay band. The default rate was used."
                                        : earning.payBandName || NOT_RECORDED,
                                },
                                {
                                    label: "Visit",
                                    value: <VisitName {...earning} />,
                                },
                                {
                                    label: "Patient",
                                    value: <PatientName {...earning} />,
                                },
                                {
                                    label: "Visit closed",
                                    value: when(detail.visitClosedAt),
                                },
                                {
                                    label: "Patient PIN",
                                    value: detail.pinCaptured
                                        ? "Captured at visit close"
                                        : "Not captured",
                                },
                            ]}
                        />
                    </SectionCard>
                    <HistoryCard
                        title="Settlement audit history"
                        history={history}
                    />
                </div>
            </div>
        </div>
    );
}

/** Where the money is now: the payout that carries it, if any (AC-8). */
function PayoutCard({
    detail: { earning, payoutId, payoutReference, payoutStatus, settledAt },
}: {
    detail: EarningDetail;
}) {
    return (
        <SectionCard title="Payout">
            <DetailGrid
                columns={1}
                items={[
                    { label: "Net amount", value: money(earning.net) },
                    ...(payoutId
                        ? [
                              {
                                  label: "Payout",
                                  value: (
                                      <TextLink
                                          href={`/finance/payouts/${encodeURIComponent(payoutId)}`}
                                      >
                                          {payoutReference || "View payout"}
                                      </TextLink>
                                  ),
                              },
                              {
                                  label: "Payout status",
                                  value: payoutStatus
                                      ? styleOf(PAYOUT_STATUS, payoutStatus)
                                            .label
                                      : NOT_RECORDED,
                              },
                          ]
                        : [
                              {
                                  label: "Payout",
                                  value: "Not in a payout yet",
                              },
                          ]),
                    {
                        label: "Settled",
                        value: settledAt ? when(settledAt) : "Not settled",
                    },
                ]}
            />
        </SectionCard>
    );
}

function DisputeCard({ dispute }: { dispute: Dispute }) {
    return (
        <SectionCard title="Dispute">
            <DetailGrid
                columns={2}
                items={[
                    { label: "Reference", value: dispute.reference },
                    {
                        label: "Where it came from",
                        value: wordFor(DISPUTE_SOURCE, dispute.source),
                    },
                    {
                        label: "Raised by",
                        value: dispute.raisedByName || NOT_RECORDED,
                    },
                    { label: "Raised at", value: when(dispute.raisedAt) },
                    {
                        label: "Amount on hold",
                        value: money(dispute.amountOnHold),
                    },
                ]}
            />
            <LabelledBlock label="Reason">
                <NoteBlock>{dispute.reason || NOT_RECORDED}</NoteBlock>
            </LabelledBlock>
            {dispute.details && (
                <LabelledBlock label="Details">
                    <NoteBlock>{dispute.details}</NoteBlock>
                </LabelledBlock>
            )}
        </SectionCard>
    );
}

/** Flag for Dispute, and its window asking why (AC-9). */
function FlagAction({ id, detail: { earning } }: ActionProps) {
    const queryClient = useQueryClient();
    const flagging = useMutation(financeMutations.dispute(queryClient, id));
    const [open, setOpen] = React.useState(false);
    const save = async (reason: string) => {
        const result = await act({
            queryClient,
            section: "settlements",
            id,
            read: () => financeApi.settlement(id),
            allowed: canFlag,
            send: () => flagging.mutateAsync(reason),
        });
        if (result === "saved")
            notify.success(
                "Settlement flagged for dispute",
                `The pay for ${earning.visitRef} is on hold.`,
            );
        return result;
    };
    return (
        <>
            <Button size="lg" onClick={() => setOpen(true)}>
                <FlagIcon data-icon="inline-start" aria-hidden="true" />
                Flag for Dispute
            </Button>
            <ReasonWindow
                open={open}
                onOpenChange={setOpen}
                title="Flag settlement for dispute?"
                description={`${money(earning.net)} for ${earning.carerName || "this carer"} will be paused until the dispute is resolved.`}
                label="Reason"
                placeholder="Say what is wrong with this settlement"
                requiredMessage="Enter a reason"
                submitLabel="Flag & Pause Payout"
                onSave={save}
            />
        </>
    );
}

/** Release or reject a disputed visit's pay, with a note (AC-10). */
function ResolveCard({ id, detail }: ActionProps) {
    const { earning } = detail;
    const queryClient = useQueryClient();
    const resolving = useMutation(financeMutations.resolve(queryClient, id));
    const [asking, setAsking] = React.useState(false);

    const save = async (input: ResolveInput) => {
        const result = await act({
            queryClient,
            section: "settlements",
            id,
            read: () => financeApi.settlement(id),
            allowed: canResolve,
            send: () => resolving.mutateAsync(input),
        });
        if (result === "saved")
            notify.success(
                input.decision === "RELEASE"
                    ? "Payment released"
                    : "Payment rejected",
                input.decision === "RELEASE"
                    ? `The pay for ${earning.visitRef} can go into the next payout.`
                    : `${earning.visitRef} will not be paid.`,
            );
        return result;
    };
    const formik = useResolveDisputeController({
        onRelease: save,
        onReject: () => setAsking(true),
    });
    const reject = async () => {
        const result = await save({
            decision: "REJECT",
            note: formik.values.note.trim(),
        });
        // The confirmation goes either way. What was typed stays in the form.
        if (typeof result === "object")
            formik.setFieldError("note", result.refused);
    };

    return (
        <SectionCard
            title="Resolve dispute"
            description="Choose what happens to this visit's pay."
        >
            <Form formik={formik} className="flex flex-col gap-5">
                <RadioGroupField
                    label="Decision"
                    required
                    columns={2}
                    options={[
                        { value: "RELEASE", label: "Release payment" },
                        { value: "REJECT", label: "Reject payment" },
                    ]}
                    field={formik.getFieldProps("decision")}
                    meta={formik.getFieldMeta("decision")}
                    helpers={formik.getFieldHelpers("decision")}
                />
                <TextareaField
                    label="Resolution note"
                    placeholder="Explain your decision"
                    hint="The carer will read this note."
                    required
                    maxLength={REASON.max}
                    field={formik.getFieldProps("note")}
                    meta={formik.getFieldMeta("note")}
                />
                <div className="flex justify-end">
                    <SubmitButton formik={formik} size="lg">
                        Resolve Dispute
                    </SubmitButton>
                </div>
            </Form>
            <ConfirmDialog
                open={asking}
                onOpenChange={setAsking}
                tone="danger"
                title="Reject this payment?"
                description={`${earning.carerName || "The carer"} will not be paid ${money(earning.net)} for ${earning.visitRef}. This cannot be undone here.`}
                confirmLabel="Reject Payment"
                onConfirm={reject}
            />
        </SectionCard>
    );
}

/** Gives a visit without a pay band one, after a preview (AC-11). */
function RecalculateCard({ id, detail: { earning } }: ActionProps) {
    const queryClient = useQueryClient();
    const bands = useQuery(pickersQueries.options("pay-bands"));
    const recalculating = useMutation(
        financeMutations.recalculate(queryClient, id),
    );
    const save = async (input: RecalculateInput) => {
        if (!ready) return "kept"; // Enter in the form gets here too.
        const result = await act({
            queryClient,
            section: "settlements",
            id,
            read: () => financeApi.settlement(id),
            allowed: canRecalculate,
            send: () => recalculating.mutateAsync(input),
        });
        if (result === "saved")
            notify.success(
                "Settlement recalculated",
                `${earning.visitRef} is still pending, with its new pay.`,
            );
        return result;
    };
    const formik = useRecalculateController({ onSave: save });
    const { payBandId } = formik.values;

    // Only the band the admin last asked to see. Another choice clears it.
    const [previewed, setPreviewed] = React.useState<string | null>(null);
    const [previewOpen, setPreviewOpen] = React.useState(false);
    const shown = previewed !== null && previewed === payBandId;
    const preview = useQuery({
        ...financeQueries.settlementPreview(id, payBandId ?? ""),
        enabled: shown,
    });
    const ready = shown && preview.isSuccess && !preview.isFetching;

    const showPreview = async () => {
        await formik.setFieldTouched("payBandId", true, true);
        if (!payBandId) return;
        setPreviewed(payBandId);
        setPreviewOpen(true);
    };
    const submit = <SubmitButton formik={formik}>Recalculate</SubmitButton>;

    return (
        <SectionCard
            title="Recalculate settlement"
            description="Choose a pay band for this visit, then preview the new pay. The chosen band also becomes the carer's pay band."
        >
            <Form formik={formik} className="flex flex-col gap-5">
                <SelectField
                    label="Pay Band"
                    placeholder={
                        bands.isPending
                            ? "Loading pay bands…"
                            : "Select pay band"
                    }
                    hint={
                        bands.isError
                            ? "We could not load the pay bands. Reload the page to try again."
                            : undefined
                    }
                    required
                    options={(bands.data ?? []).map(band => ({
                        value: band.id,
                        label: band.name,
                    }))}
                    field={formik.getFieldProps("payBandId")}
                    meta={formik.getFieldMeta("payBandId")}
                    helpers={formik.getFieldHelpers("payBandId")}
                />
                <TextareaField
                    label="Note"
                    placeholder="Explain why you chose this pay band"
                    required
                    maxLength={REASON.max}
                    field={formik.getFieldProps("note")}
                    meta={formik.getFieldMeta("note")}
                />
                <div className="flex flex-wrap justify-end gap-3">
                    <Button variant="secondary" onClick={showPreview}>
                        Preview calculation
                    </Button>
                    {ready ? (
                        submit
                    ) : (
                        <DisabledReason reason="Preview the calculation first">
                            {submit}
                        </DisabledReason>
                    )}
                </div>
            </Form>
            <ProposedBreakdownSheet
                open={previewOpen}
                onOpenChange={setPreviewOpen}
                earning={earning}
                preview={preview}
            />
        </SectionCard>
    );
}
