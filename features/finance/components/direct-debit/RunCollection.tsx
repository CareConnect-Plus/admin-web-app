"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlayIcon } from "lucide-react";

import {
    ActionDialogFooter,
    ActionDialogShell,
    useDialogAction,
} from "@/components/patterns/dialogs/action-dialog";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Loaded } from "@/components/patterns/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    NOT_RECORDED,
    plural,
} from "@/features/clinical/components/ClinicalBits";
import { financeApi } from "@/features/finance/api/financeApi";
import {
    askAgain,
    financeMutations,
    financeQueries,
} from "@/features/finance/api/financeQueries";
import { day, money } from "@/features/finance/components/FinanceKit";
import type { useRun } from "@/features/finance/hooks/useRun";
import { mustBeSaved } from "@/features/finance/lib/act";
import { todayInLagos } from "@/features/finance/lib/days";
import type { CollectionRun, EligibleList } from "@/features/finance/types";
import { readFresh } from "@/hooks/useClash";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";

type Run = ReturnType<typeof useRun>;

/** "January 2027": the month of today in Lagos. */
const cycleName = () =>
    formatDate(todayInLagos()).split(" ").slice(1).join(" ");

/** The same mandates, days and amounts, in any order. */
const sameBatch = (a: EligibleList, b: EligibleList) => {
    const lines = ({ mandates }: EligibleList) =>
        mandates
            .map(m => [m.mandateId, m.reference, m.amount, m.dueOn].join("|"))
            .toSorted()
            .join("\n");
    return a.total === b.total && lines(a) === lines(b);
};

/** The header button and its window (spec 0010 AC-20). */
export function RunCollection({ run }: { run: Run }) {
    const [open, setOpen] = React.useState(false);
    const button = (
        <Button size="lg" onClick={() => setOpen(true)}>
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
            Run Collection
        </Button>
    );
    return (
        <>
            {run.blocked ? (
                <DisabledReason reason={run.blocked}>{button}</DisabledReason>
            ) : (
                button
            )}
            <RunWindow run={run} open={open} onOpenChange={setOpen} />
        </>
    );
}

/**
 * "Run Direct Debit Collection": the mandates the API says are due now and
 * their total. They are read again just before the run. If anything changed,
 * the new list shows and the admin confirms again.
 */
function RunWindow({
    run,
    open,
    onOpenChange,
}: {
    run: Run;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const queryClient = useQueryClient();
    const due = useQuery({
        ...financeQueries.eligibleMandates(),
        enabled: open,
    });
    const running = useMutation(financeMutations.runCollection(queryClient));
    const cancelRef = React.useRef<HTMLButtonElement>(null);
    const [changed, setChanged] = React.useState(false);
    const {
        pending,
        run: whilePending,
        handleOpenChange,
        finalFocus,
    } = useDialogAction({
        open,
        onOpenChange: next => {
            if (!next) setChanged(false);
            onOpenChange(next);
        },
    });
    const shown = due.isError || due.isFetching ? undefined : due.data;

    const confirm = async () => {
        if (!shown) return;
        const now = await readFresh(() => financeApi.eligibleMandates());
        if (!now) throw new Error("Nothing was sent");
        if (!sameBatch(now, shown)) {
            queryClient.setQueryData(
                financeQueries.eligibleMandates().queryKey,
                now,
            );
            setChanged(true);
            throw new Error("Nothing was sent");
        }
        let opened: CollectionRun | null = null;
        const result = await run.send(
            async () => {
                opened = await running.mutateAsync();
            },
            () => askAgain(queryClient, "mandates"),
        );
        if (result === "lost") return; // The page asks the admin to check.
        if (result !== "saved") void due.refetch();
        mustBeSaved(result);
        const { created, total } = opened ?? { created: 0, total: null };
        notify.success(
            `${plural(created, "collection", "collections")} opened`,
            `${money(total)} in total. Record each result once the bank answers.`,
        );
    };

    const button = (
        <Button loading={pending} onClick={() => whilePending(confirm)}>
            Confirm & Execute Run
        </Button>
    );
    const blocked = !shown
        ? "Wait for the list of mandates"
        : shown.mandates.length === 0
          ? "No mandate is due today"
          : null;

    return (
        <ActionDialogShell
            kind="alert"
            open={open}
            onOpenChange={handleOpenChange}
            tone="info"
            title="Run Direct Debit Collection"
            description={`${cycleName()} Billing Cycle · Automated Bank Debit Batch.`}
            pending={pending}
            initialFocus={cancelRef}
            finalFocus={finalFocus}
        >
            {changed && (
                <Alert tone="warning" title="The list changed">
                    Nothing was sent. Check the new list and total, then confirm
                    again.
                </Alert>
            )}
            <Loaded query={due} label="the mandates that are due" data={shown}>
                {batch => <Batch batch={batch} />}
            </Loaded>
            <ActionDialogFooter>
                <Button
                    ref={cancelRef}
                    variant="secondary"
                    disabled={pending}
                    onClick={() => handleOpenChange(false)}
                >
                    Cancel
                </Button>
                {blocked ? (
                    <DisabledReason reason={blocked}>{button}</DisabledReason>
                ) : (
                    button
                )}
            </ActionDialogFooter>
        </ActionDialogShell>
    );
}

function Batch({ batch: { mandates, total } }: { batch: EligibleList }) {
    return (
        <div className="flex flex-col gap-5 text-sm">
            <dl className="grid grid-cols-2 gap-3">
                <Stat
                    label="Eligible active mandates"
                    value={plural(mandates.length, "Patient", "Patients")}
                />
                <Stat label="Total collection batch" value={money(total)} />
            </dl>
            <section
                aria-labelledby="run-included"
                className="flex flex-col gap-2"
            >
                <h3
                    id="run-included"
                    className="text-foreground text-sm font-semibold"
                >
                    Included in Run
                </h3>
                {mandates.length === 0 ? (
                    <p className="text-muted-foreground">
                        No mandate is due today.
                    </p>
                ) : (
                    <ul className="border-border divide-border max-h-60 divide-y overflow-y-auto rounded-md border">
                        {mandates.map(mandate => (
                            <li
                                key={mandate.reference}
                                className="flex items-center justify-between gap-4 px-3 py-2.5"
                            >
                                <span className="flex min-w-0 flex-col">
                                    <span className="text-foreground font-medium">
                                        {mandate.patientName || NOT_RECORDED}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {`Due ${day(mandate.dueOn)}`}
                                    </span>
                                </span>
                                <span className="text-foreground shrink-0 font-semibold tabular-nums">
                                    {money(mandate.amount)}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="bg-muted flex flex-col gap-1 rounded-md px-3 py-2.5">
            <dt className="text-muted-foreground text-xs font-medium">
                {label}
            </dt>
            <dd className="text-foreground text-lg font-semibold tabular-nums">
                {value}
            </dd>
        </div>
    );
}
