"use client";

import * as React from "react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { formatNumber } from "@/lib/format";

type Loss = {
    /** Organisations on the plan now. */
    tenants: number;
    /** One for each thing they lose, from `lossLines`. */
    lines: readonly string[];
};

/** Asks before an edit that takes something away, in a `PlanLossDialog`. */
export function useLossCheck() {
    const [state, setState] = React.useState<{
        open: boolean;
        loss: Loss;
        resolve: (save: boolean) => void;
    }>({ open: false, loss: { tenants: 0, lines: [] }, resolve: () => {} });
    return {
        ask: (loss: Loss) =>
            new Promise<boolean>(resolve => {
                setState({ open: true, loss, resolve });
            }),
        dialog: {
            open: state.open,
            loss: state.loss,
            onAnswer: (save: boolean) => {
                setState(current => ({ ...current, open: false }));
                state.resolve(save);
            },
        },
    };
}

/** What organisations on the plan would lose (spec 0022 AC-9). Not in the Figma. */
export function PlanLossDialog({
    open,
    loss: { tenants, lines },
    onAnswer,
}: {
    open: boolean;
    loss: Loss;
    onAnswer: (save: boolean) => void;
}) {
    return (
        <ConfirmDialog
            open={open}
            // Confirming has answered already, so this only counts for Cancel.
            onOpenChange={next => !next && onAnswer(false)}
            tone="warning"
            title="Take this away from organisations?"
            description={
                <div className="flex flex-col gap-3">
                    <p>
                        {tenants === 1
                            ? "1 organisation is on this plan. Saving applies to it at once."
                            : `${formatNumber(tenants)} organisations are on this plan. Saving applies to them at once.`}
                    </p>
                    <ul className="list-disc pl-5">
                        {lines.map(line => (
                            <li key={line}>{line}</li>
                        ))}
                    </ul>
                </div>
            }
            confirmLabel="Save changes"
            onConfirm={async () => onAnswer(true)}
        />
    );
}
