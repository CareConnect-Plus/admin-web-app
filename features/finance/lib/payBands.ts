import { todayInLagos } from "@/features/finance/lib/days";
import type { PayBandDetail, StaffRate } from "@/features/finance/types";

/** The rate in force now. The form starts from it and compares with it. */
export const currentRate = ({ payBand, rateHistory }: PayBandDetail) =>
    rateHistory.find(({ current }) => current)?.hourlyRate ??
    payBand.hourlyRate;

/** Newest start day first. */
export const newestRates = (rates: readonly StaffRate[]) =>
    rates.toSorted((a, b) =>
        (b.effectiveDate ?? "").localeCompare(a.effectiveDate ?? ""),
    );

export const rateState = ({ current, effectiveDate }: StaffRate) =>
    current
        ? "CURRENT"
        : (effectiveDate ?? "") > todayInLagos()
          ? "SCHEDULED"
          : "SUPERSEDED";

/** Every value the form can change. */
const edited = (detail: PayBandDetail) =>
    JSON.stringify([
        detail.payBand.name,
        currentRate(detail) ?? null,
        newestRates(detail.rateHistory).map(rate => [
            rate.hourlyRate ?? null,
            rate.effectiveDate ?? null,
        ]),
        detail.payBand.staffTypes.map(({ id }) => id).toSorted(),
    ]);
export const samePayBand = (a: PayBandDetail, b: PayBandDetail) =>
    edited(a) === edited(b);
