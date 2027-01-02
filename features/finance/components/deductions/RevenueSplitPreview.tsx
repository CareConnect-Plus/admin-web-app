"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { SectionCard } from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { financeQueries } from "@/features/finance/api/financeQueries";
import { money, takenOff } from "@/features/finance/components/FinanceKit";
import { parseAmount } from "@/features/finance/rules";
import type { Entry } from "@/features/finance/types";
import { useDebounce } from "@/hooks/useDebounce";

const DEFAULT_SAMPLE = "10,000.00";
const TYPING_PAUSE_MS = 400;

/**
 * "Revenue-split preview": what the API says is left of a sample amount after
 * each deduction. It asks once typing stops, and only while every entry is
 * valid. Nothing is saved, and a failure shows only here.
 */
export function RevenueSplitPreview({
    entries,
}: {
    /** Null while an entry is not valid. */
    entries: Entry[] | null;
}) {
    const inputId = React.useId();
    const [sample, setSample] = React.useState(DEFAULT_SAMPLE);

    const gross = parseAmount(sample);
    // As text, so the same values count as unchanged.
    const ask = JSON.stringify({ gross, entries });
    const settled = useDebounce(ask, TYPING_PAUSE_MS);
    const asked = JSON.parse(settled) as {
        gross: number | null;
        entries: Entry[] | null;
    };
    const valid = gross !== null && entries !== null && entries.length > 0;
    const preview = useQuery({
        ...financeQueries.deductionPreview(
            asked.gross ?? 0,
            asked.entries ?? [],
        ),
        enabled:
            valid && asked.gross !== null && (asked.entries?.length ?? 0) > 0,
    });
    const result = valid && !preview.isError ? preview.data : undefined;

    return (
        <SectionCard
            title="Revenue-split preview"
            description={
                valid
                    ? "Illustrative gross earnings"
                    : "Enter sample earnings and complete every deductible to see a preview."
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
            {valid && preview.isError ? (
                <div className="flex flex-col items-start gap-3 text-sm">
                    <p role="status" className="text-subtle-foreground">
                        We could not load the preview. You can still save.
                    </p>
                    <Button
                        variant="secondary"
                        size="sm"
                        loading={preview.isFetching}
                        onClick={() => void preview.refetch()}
                    >
                        Try again
                    </Button>
                </div>
            ) : result ? (
                <div
                    aria-busy={preview.isFetching || undefined}
                    className="flex flex-col gap-5"
                >
                    <ol className="flex flex-col gap-4 text-sm">
                        {result.lines.map((line, index) => (
                            <li
                                key={index}
                                className="flex items-center justify-between gap-4"
                            >
                                <span className="text-subtle-foreground">
                                    {`${index + 1}  ${line.name} · ${line.percent ?? "?"}%`}
                                </span>
                                <span className="text-foreground font-semibold tabular-nums">
                                    {takenOff(line.amount)}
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
                            {money(result.net)}
                        </span>
                    </div>
                </div>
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
