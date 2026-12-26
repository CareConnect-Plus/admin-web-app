"use client";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { formatBank, type Mandate } from "@/features/finance/stubs/directDebit";
import { formatMoney } from "@/lib/format";

/**
 * "Run Direct Debit Collection": the batch for this billing cycle, with how
 * many mandates and how much it will collect, and who is included.
 */
export function RunCollectionDialog({
    open,
    onOpenChange,
    mandates,
    onConfirm,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The active mandates the run will debit. */
    mandates: readonly Mandate[];
    onConfirm: () => Promise<void>;
}) {
    const total = mandates.reduce((sum, m) => sum + m.amount, 0);
    const patients = `${mandates.length} ${mandates.length === 1 ? "Patient" : "Patients"}`;

    return (
        <ConfirmDialog
            open={open}
            onOpenChange={onOpenChange}
            tone="info"
            title="Run Direct Debit Collection"
            description={
                <div className="flex flex-col gap-5">
                    <p>
                        December 2026 Billing Cycle · Automated Bank Debit
                        Batch.
                    </p>
                    <dl className="grid grid-cols-2 gap-3">
                        <Stat
                            label="Eligible active mandates"
                            value={patients}
                        />
                        <Stat
                            label="Total collection batch"
                            value={formatMoney(total)}
                        />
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
                        <ul className="border-border divide-border divide-y rounded-md border">
                            {mandates.map(m => (
                                <li
                                    key={m.ref}
                                    className="flex items-center justify-between gap-4 px-3 py-2.5"
                                >
                                    <span className="flex min-w-0 flex-col">
                                        <span className="text-foreground font-medium">
                                            {m.patient.name}
                                        </span>
                                        <span className="text-muted-foreground">
                                            {formatBank(m)}
                                        </span>
                                    </span>
                                    <span className="text-foreground shrink-0 font-semibold tabular-nums">
                                        {formatMoney(m.amount)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>
            }
            confirmLabel="Confirm & Execute Run"
            onConfirm={onConfirm}
        />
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
