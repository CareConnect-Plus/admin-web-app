"use client";

import * as React from "react";

import { SectionCard } from "@/components/patterns/page";
import { Input } from "@/components/ui/input";
import {
    applyDeductions,
    type DeductionRule,
} from "@/features/finance/stubs/deductions";
import { formatMoney } from "@/lib/format";

const AMOUNT = /^\d{1,3}(,?\d{3})*(\.\d{1,2})?$/;
const DEFAULT_SAMPLE = "10,000.00";

/**
 * "Revenue-split preview": a sample gross amount, each deduction in order
 * (each taken from what is left), and the carer's net. Only rules with a
 * name and a percent are shown. The sample is local and never saved.
 */
export function RevenueSplitPreview({
    rules,
}: {
    rules: readonly DeductionRule[];
}) {
    const inputId = React.useId();
    const [sample, setSample] = React.useState(DEFAULT_SAMPLE);

    const text = sample.trim();
    const gross = AMOUNT.test(text) ? Number(text.replace(/,/g, "")) : null;
    const usable = rules.filter(rule => rule.name.trim() && rule.percent > 0);
    const result =
        gross !== null && usable.length > 0
            ? applyDeductions(gross, usable)
            : null;

    return (
        <SectionCard
            title="Revenue-split preview"
            description={
                result
                    ? "Illustrative gross earnings"
                    : "No deductions entered yet. Enter sample earnings and a deductible to see a preview."
            }
        >
            <label htmlFor={inputId} className="sr-only">
                Sample gross earnings
            </label>
            <Input
                id={inputId}
                inputMode="decimal"
                placeholder="Enter sample amount"
                value={sample}
                onChange={event => setSample(event.target.value)}
            />
            {result ? (
                <>
                    <ol className="flex flex-col gap-4 text-sm">
                        {result.applied.map((rule, index) => (
                            <li
                                key={`${rule.name}-${index}`}
                                className="flex items-center justify-between gap-4"
                            >
                                <span className="text-subtle-foreground">
                                    {`${index + 1}  ${rule.name} · ${rule.percent}%`}
                                </span>
                                <span className="text-foreground font-semibold tabular-nums">
                                    {`−${formatMoney(rule.amount)}`}
                                </span>
                            </li>
                        ))}
                    </ol>
                    <div
                        aria-live="polite"
                        className="bg-success-tint flex flex-col gap-1 rounded-lg p-3.5"
                    >
                        <span className="text-success text-sm">
                            Net carer earnings
                        </span>
                        <span className="text-success text-metric font-bold tabular-nums">
                            {formatMoney(result.net)}
                        </span>
                    </div>
                </>
            ) : (
                <div className="flex flex-col gap-2 text-sm">
                    <span className="text-subtle-foreground">
                        Net carer earnings
                    </span>
                    <span className="text-foreground text-2xl font-bold">
                        –<span className="sr-only">Not available</span>
                    </span>
                </div>
            )}
        </SectionCard>
    );
}
