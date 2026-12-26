"use client";

import { DetailGrid } from "@/components/patterns/page";
import { SideSheet } from "@/components/patterns/side-sheet";
import {
    AmountRow,
    formatDeduction,
} from "@/features/finance/components/FinanceBits";
import { applyDeductions } from "@/features/finance/stubs/deductions";
import type { PayBand } from "@/features/finance/stubs/payBands";
import type { Settlement } from "@/features/finance/stubs/settlements";
import { formatDuration, formatMoney, formatNumber } from "@/lib/format";

/**
 * "Proposed earnings breakdown": what the settlement would credit if it were
 * retried on `band`. Gross is the band's rate times the payable hours, then
 * the settlement's deductions apply in sequence.
 */
export function ProposedBreakdownSheet({
    open,
    onOpenChange,
    settlement,
    band,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    settlement: Settlement;
    band: PayBand | null;
}) {
    const hours = settlement.payableMinutes / 60;
    const gross = band ? Math.round(band.hourlyRate * hours * 100) / 100 : 0;
    const { applied, net } = applyDeductions(gross, settlement.rules);

    return (
        <SideSheet
            open={open}
            onOpenChange={onOpenChange}
            title="Proposed earnings breakdown"
        >
            {band && (
                <div className="flex flex-col gap-6">
                    <DetailGrid
                        items={[
                            {
                                label: "Actual elapsed",
                                value: formatDuration(settlement.actualMinutes),
                            },
                            {
                                label: "Subscription limit",
                                value: formatDuration(settlement.limitMinutes),
                            },
                            {
                                label: "Payable time",
                                value: formatDuration(
                                    settlement.payableMinutes,
                                ),
                            },
                        ]}
                    />
                    <AmountRow
                        label="Gross earnings"
                        hint={`${formatMoney(band.hourlyRate)} per hour × ${formatNumber(hours)} payable hours`}
                        amount={formatMoney(gross)}
                    />
                    <section
                        aria-labelledby="proposed-deductions"
                        className="flex flex-col gap-4"
                    >
                        <h3
                            id="proposed-deductions"
                            className="text-foreground text-lg font-semibold"
                        >
                            Deductions · Employee sequence
                        </h3>
                        <ol className="flex flex-col gap-4">
                            {applied.map((rule, index) => (
                                <li key={rule.name}>
                                    <AmountRow
                                        label={`${String(index + 1).padStart(2, "0")} · ${rule.name}`}
                                        hint={
                                            index === 0
                                                ? `${rule.percent}% of gross earnings (${formatMoney(rule.base)})`
                                                : `${rule.percent}% of the remaining amount (${formatMoney(rule.base)})`
                                        }
                                        amount={formatDeduction(rule.amount)}
                                    />
                                </li>
                            ))}
                        </ol>
                    </section>
                    <AmountRow
                        label="Net earnings preview"
                        hint="Expected wallet credit"
                        amount={formatMoney(net)}
                        emphasis
                    />
                </div>
            )}
        </SideSheet>
    );
}
