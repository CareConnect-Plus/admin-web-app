"use client";

import * as React from "react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import type { Losses } from "@/features/tenants/safety";
import { featureLabel } from "@/features/tenants/tenantLabels";
import { formatNumber } from "@/lib/format";

const NOTHING: Losses = {
    features: [],
    limits: [],
    unknownPatientLimit: false,
};

/** Asks before a save that takes something away, in a `LossDialog` (AC-15). */
export function useLossCheck() {
    const [state, setState] = React.useState<{
        open: boolean;
        losses: Losses;
        resolve: (save: boolean) => void;
    }>({ open: false, losses: NOTHING, resolve: () => {} });
    return {
        ask: (losses: Losses) =>
            new Promise<boolean>(resolve => {
                setState({ open: true, losses, resolve });
            }),
        dialog: {
            open: state.open,
            losses: state.losses,
            onAnswer: (save: boolean) => {
                setState(current => ({ ...current, open: false }));
                state.resolve(save);
            },
        },
    };
}

/** Lists each thing a tenant would lose. Not drawn in the Figma. */
export function LossDialog({
    open,
    losses: { features, limits, unknownPatientLimit },
    onAnswer,
}: {
    open: boolean;
    losses: Losses;
    onAnswer: (save: boolean) => void;
}) {
    return (
        <ConfirmDialog
            open={open}
            // Confirming has answered already, so this only counts for Cancel.
            onOpenChange={next => !next && onAnswer(false)}
            tone="warning"
            title="Take this away from the tenant?"
            description={
                <div className="flex flex-col gap-3">
                    {features.length > 0 && (
                        <LossList title="Features they will lose">
                            {features.map(key => (
                                <li key={key}>{featureLabel(key)}</li>
                            ))}
                        </LossList>
                    )}
                    {(limits.length > 0 || unknownPatientLimit) && (
                        <LossList title="Limits to check">
                            {limits.map(({ kind, limit, inUse }) => (
                                <li key={kind}>
                                    {`The limit will be ${formatNumber(limit)} ${kind}, and ${formatNumber(inUse)} are active now.`}
                                </li>
                            ))}
                            {unknownPatientLimit && (
                                <li>
                                    The new patient limit is not known, because
                                    the plan could not be read. It may be lower
                                    than what is in use.
                                </li>
                            )}
                        </LossList>
                    )}
                </div>
            }
            confirmLabel="Save changes"
            onConfirm={async () => onAnswer(true)}
        />
    );
}

function LossList({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <div>
            <p className="text-foreground font-medium">{title}</p>
            <ul className="list-disc pl-5">{children}</ul>
        </div>
    );
}
