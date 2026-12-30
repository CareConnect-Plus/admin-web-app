import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { RenewalsPanel } from "@/features/renewals/components/RenewalsPanel";
import {
    RENEWAL_COUNTS_STUB,
    RENEWALS_STUB,
} from "@/features/renewals/stubs/renewals";
import type { RenewalCounts, RenewalRow } from "@/features/renewals/types";

/** The Figma card: 20px padding with its border, a 16px label, natural line heights. */
const CARD = {
    className: "p-4.75 shadow-xs",
    labelClassName: "text-base leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
    hintClassName: "leading-[normal]",
};

type RenewalsScreenProps = {
    counts?: RenewalCounts;
    renewals?: readonly RenewalRow[];
};

/**
 * Every tenant's subscription: how many are active, expiring, in grace or
 * expired, and the renewals table. UI only (spec 0021, Figma nodes
 * 4604:117408 filled and 4604:117341 empty).
 */
export function RenewalsScreen({
    counts = RENEWAL_COUNTS_STUB, // STUB: becomes the renewal summary query
    renewals = RENEWALS_STUB, // STUB: becomes the renewals query
}: RenewalsScreenProps) {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Subscription Renewal & Expiry Management"
                description={
                    <span className="block text-base leading-[normal]">
                        Monitor tenant subscription renewals, track upcoming
                        expiries, and manage renewal reminders, grace periods
                        and subscription extensions.
                    </span>
                }
            />
            <div className="flex flex-col gap-6">
                <MetricGroup className="lg:grid-cols-4">
                    <MetricCard
                        label="Active subscriptions"
                        value={counts.active}
                        hint="Currently active"
                        {...CARD}
                    />
                    <MetricCard
                        label="Expiring soon"
                        value={counts.expiringSoon}
                        hint="Within 30 days"
                        {...CARD}
                    />
                    <MetricCard
                        label="In grace period"
                        value={counts.gracePeriod}
                        hint="Awaiting renewal"
                        {...CARD}
                    />
                    <MetricCard
                        label="Expired / Suspended"
                        value={counts.expiredOrSuspended}
                        hint="Requires attention"
                        {...CARD}
                    />
                </MetricGroup>
                <RenewalsPanel rows={renewals} />
            </div>
        </div>
    );
}
