"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BanknoteIcon } from "lucide-react";

import { DateField } from "@/components/form/date-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    NOT_RECORDED,
    TextLink,
    plural,
} from "@/features/clinical/components/ClinicalBits";
import {
    askAgain,
    financeMutations,
} from "@/features/finance/api/financeQueries";
import { AmountRow } from "@/features/finance/components/FinanceBits";
import { day, money } from "@/features/finance/components/FinanceKit";
import { SKIP_REASON } from "@/features/finance/components/financeStatus";
import type { useRun } from "@/features/finance/hooks/useRun";
import { useRunPayoutsController } from "@/features/finance/hooks/useRunPayoutsController";
import { dayFromToday } from "@/features/finance/lib/days";
import type { RunResult } from "@/features/finance/types";
import {
    DialogForm,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import { humanizeEnum } from "@/lib/format";

type Run = ReturnType<typeof useRun>;

/** The header button, the window that asks for an end date, and the result. */
export function RunPayouts({
    run,
    unpaid,
}: {
    run: Run;
    /** What is not in a payout yet, over all dates. */
    unpaid: number | null | undefined;
}) {
    const [open, setOpen] = React.useState(false);
    const [result, setResult] = React.useState<RunResult | null>(null);
    const [showResult, setShowResult] = React.useState(false);

    const button = (
        <Button size="lg" onClick={() => setOpen(true)}>
            <BanknoteIcon data-icon="inline-start" aria-hidden="true" />
            Run Payouts
        </Button>
    );
    return (
        <>
            {run.blocked ? (
                <DisabledReason reason={run.blocked}>{button}</DisabledReason>
            ) : (
                button
            )}
            <FormDialog
                open={open}
                onOpenChange={setOpen}
                keepFocus={showResult}
                title="Run payouts"
                description="This creates one pending payout per carer. Record each result after you send the money."
            >
                <RunForm
                    run={run}
                    unpaid={unpaid}
                    onDone={made => {
                        setOpen(false);
                        if (!made) return;
                        setResult(made);
                        setShowResult(true);
                    }}
                />
            </FormDialog>
            {result && (
                <ResultDialog
                    open={showResult}
                    onOpenChange={setShowResult}
                    result={result}
                />
            )}
        </>
    );
}

function RunForm({
    run,
    unpaid,
    onDone,
}: {
    run: Run;
    unpaid: number | null | undefined;
    /** Null when no answer came: the page then asks the admin to check. */
    onDone: (result: RunResult | null) => void;
}) {
    const queryClient = useQueryClient();
    const running = useMutation(financeMutations.runPayouts(queryClient));
    const formik = useRunPayoutsController({
        onRun: async periodEnd => {
            let made: RunResult | null = null;
            const result = await run.send(
                async () => {
                    made = await running.mutateAsync(periodEnd);
                },
                () => askAgain(queryClient, "payouts"),
            );
            if (result === "saved" || result === "lost") onDone(made);
            return result;
        },
    });
    return (
        <DialogForm formik={formik} submitLabel="Run Payouts" blocked={null}>
            <AmountRow
                label="Not in a payout yet"
                hint="All dates"
                amount={money(unpaid)}
            />
            <DateField
                label="Pay visits up to"
                hint="Visits after this day wait for the next run."
                required
                maxDate={dayFromToday(-1)}
                opensOn="max"
                field={formik.getFieldProps("periodEnd")}
                meta={formik.getFieldMeta("periodEnd")}
                helpers={formik.getFieldHelpers("periodEnd")}
            />
        </DialogForm>
    );
}

/** What the run made, and who it left out. */
function ResultDialog({
    open,
    onOpenChange,
    result: { periodEnd, created, total, skipped },
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    result: RunResult;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[614px]">
                <DialogHeader>
                    <DialogTitle>
                        {created.length === 0
                            ? "No payouts were created"
                            : `${plural(created.length, "payout", "payouts")} created`}
                    </DialogTitle>
                    <DialogDescription>
                        {created.length === 0 && skipped.length === 0
                            ? `No carer had pay waiting up to ${day(periodEnd)}.`
                            : `For visits up to ${day(periodEnd)}. Send the money at the bank, then record each result.`}
                    </DialogDescription>
                </DialogHeader>
                {created.length > 0 && (
                    <div className="flex flex-col gap-4">
                        <ul
                            aria-label="Payouts created"
                            className="flex flex-col gap-3 text-sm"
                        >
                            {created.map(payout => (
                                <li
                                    key={payout.id}
                                    className="flex items-center justify-between gap-4"
                                >
                                    <span className="flex min-w-0 flex-col">
                                        <span className="text-foreground font-medium">
                                            {payout.carerName || NOT_RECORDED}
                                        </span>
                                        <TextLink
                                            href={`/finance/payouts/${encodeURIComponent(payout.id)}`}
                                        >
                                            {payout.reference}
                                        </TextLink>
                                    </span>
                                    <span className="tabular-nums">
                                        {money(payout.amount)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                        <hr className="border-border" />
                        <AmountRow label="Total" amount={money(total)} />
                    </div>
                )}
                {skipped.length > 0 && (
                    <section
                        aria-labelledby="skipped-carers"
                        className="flex flex-col gap-3 text-sm"
                    >
                        <h3
                            id="skipped-carers"
                            className="text-foreground text-base font-semibold"
                        >
                            {`${plural(skipped.length, "carer", "carers")} skipped`}
                        </h3>
                        <ul className="flex flex-col gap-3">
                            {skipped.map((row, index) => (
                                <li
                                    key={row.carerId ?? index}
                                    className="flex items-center justify-between gap-4"
                                >
                                    <span className="flex min-w-0 flex-col">
                                        <span className="text-foreground font-medium">
                                            {row.carerName || NOT_RECORDED}
                                        </span>
                                        <span className="text-muted-foreground">
                                            {row.reason
                                                ? (SKIP_REASON[row.reason] ??
                                                  humanizeEnum(row.reason))
                                                : NOT_RECORDED}
                                        </span>
                                    </span>
                                    <span className="tabular-nums">
                                        {money(row.amount)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
                <DialogFooter>
                    <Button onClick={() => onOpenChange(false)}>Done</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
