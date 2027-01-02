"use client";

import * as React from "react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { formatNumber } from "@/lib/format";

type Start = {
    /** Organisations on the plan now. */
    tenants: number;
    /** The plan has no rate in effect yet. */
    first: boolean;
    /** One for each figure that changes, from `priceLines`. */
    lines: readonly string[];
};

/** Asks before a rate that starts today, in a `StartTodayDialog`. */
export function useStartToday() {
    const [state, setState] = React.useState<{
        open: boolean;
        start: Start;
        resolve: (save: boolean) => void;
    }>({
        open: false,
        start: { tenants: 0, first: false, lines: [] },
        resolve: () => {},
    });
    return {
        ask: (start: Start) =>
            new Promise<boolean>(resolve => {
                setState({ open: true, start, resolve });
            }),
        dialog: {
            open: state.open,
            start: state.start,
            onAnswer: (save: boolean) => {
                setState(current => ({ ...current, open: false }));
                state.resolve(save);
            },
        },
    };
}

/** What a rate that starts today changes (spec 0025 AC-10). Not in the Figma. */
export function StartTodayDialog({
    open,
    start: { tenants, first, lines },
    onAnswer,
}: {
    open: boolean;
    start: Start;
    onAnswer: (save: boolean) => void;
}) {
    return (
        <ConfirmDialog
            open={open}
            // Confirming has answered already, so this only counts for Cancel.
            onOpenChange={next => !next && onAnswer(false)}
            tone="warning"
            title={
                first ? "Start this price today?" : "Change this price today?"
            }
            description={
                <div className="flex flex-col gap-3">
                    <p>
                        {tenants === 1
                            ? "1 organisation is on this plan."
                            : `${formatNumber(tenants)} organisations are on this plan.`}{" "}
                        The rate starts today and cannot be cancelled.
                    </p>
                    <ul className="list-disc pl-5">
                        {lines.map(line => (
                            <li key={line}>{line}</li>
                        ))}
                    </ul>
                </div>
            }
            confirmLabel="Start today"
            onConfirm={async () => onAnswer(true)}
        />
    );
}
