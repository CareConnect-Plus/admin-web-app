"use client";

import type { UseQueryResult } from "@tanstack/react-query";

import { DetailGrid } from "@/components/patterns/page";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Loaded } from "@/components/patterns/states";
import { AmountRow } from "@/features/finance/components/FinanceBits";
import { money, takenOff } from "@/features/finance/components/FinanceKit";
import type { Calculation, EarningRow } from "@/features/finance/types";
import { formatDuration } from "@/lib/format";

/**
 * "Proposed earnings breakdown": what the API says the visit would pay with
 * the chosen pay band. Nothing is saved.
 */
export function ProposedBreakdownSheet({
    open,
    onOpenChange,
    earning,
    preview,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    earning: EarningRow;
    preview: UseQueryResult<Calculation>;
}) {
    return (
        <SideSheet
            open={open}
            onOpenChange={onOpenChange}
            title="Proposed earnings breakdown"
        >
            <Loaded query={preview} label="the preview">
                {proposed => (
                    <div className="flex flex-col gap-6">
                        <DetailGrid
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
                                    value: formatDuration(
                                        proposed.payableMinutes,
                                    ),
                                },
                            ]}
                        />
                        <AmountRow
                            label="Gross earnings"
                            hint={`${money(proposed.hourlyRate)} per hour for ${formatDuration(proposed.payableMinutes)}`}
                            amount={money(proposed.gross)}
                        />
                        <section
                            aria-labelledby="proposed-deductions"
                            className="flex flex-col gap-4"
                        >
                            <h3
                                id="proposed-deductions"
                                className="text-foreground text-lg font-semibold"
                            >
                                Deductions
                            </h3>
                            <ol className="flex flex-col gap-4">
                                {proposed.deductions.map(({ name, amount }) => (
                                    <li key={name}>
                                        <AmountRow
                                            label={name}
                                            amount={takenOff(amount)}
                                        />
                                    </li>
                                ))}
                            </ol>
                        </section>
                        <AmountRow
                            label="Net earnings preview"
                            hint="What the carer would be paid"
                            amount={money(proposed.net)}
                            emphasis
                        />
                    </div>
                )}
            </Loaded>
        </SideSheet>
    );
}
