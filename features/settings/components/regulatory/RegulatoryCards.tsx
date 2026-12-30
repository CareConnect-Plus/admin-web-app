import * as React from "react";

import { SectionCard } from "@/components/patterns/page";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { ResidencyConfirmation } from "@/features/settings/stubs/regulatorySettings";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/*
 * The four cards of the Regulatory & Compliance page (spec 0018), shared by
 * the form and the read only view.
 */

/** Two columns that stack on their own, so cards of any height sit 24px apart. */
export function CardColumns({
    left,
    right,
}: {
    left: React.ReactNode;
    right: React.ReactNode;
}) {
    return (
        <div className="grid items-start gap-6 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-6">{left}</div>
            <div className="flex min-w-0 flex-col gap-6">{right}</div>
        </div>
    );
}

/** One label and value, as the Data Residency card draws them. */
export function Fact({
    label,
    wide = false,
    children,
}: {
    label: string;
    /** Takes the whole row. */
    wide?: boolean;
    children: React.ReactNode;
}) {
    return (
        <div
            className={cn(
                "flex min-w-0 flex-col gap-1.5",
                wide && "col-span-full",
            )}
        >
            <dt className="text-muted-foreground text-sm">{label}</dt>
            <dd className="text-foreground text-base font-medium wrap-break-word">
                {children}
            </dd>
        </div>
    );
}

/** The Figma's dash, read out as words. */
export function NotSet({ children }: { children: string }) {
    return (
        <>
            <span aria-hidden="true">-</span>
            <span className="sr-only">{children}</span>
        </>
    );
}

/** The saved confirmation; the badge never follows an unsaved tick. */
export function DataResidencyCard({
    residency,
    children,
}: {
    residency: ResidencyConfirmation | null;
    children?: React.ReactNode;
}) {
    const pending = <NotSet>Not confirmed yet</NotSet>;
    return (
        <SectionCard
            title="Data Residency"
            description="Confirm that platform data is hosted and processed within Nigeria"
            badge={
                residency ? (
                    <Badge tone="success">Confirmed</Badge>
                ) : (
                    <Badge tone="warning">Pending Confirmation</Badge>
                )
            }
        >
            <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <Fact label="Hosting region">
                    {residency?.region ?? pending}
                </Fact>
                <Fact label="Last verified">
                    {residency ? (
                        <time dateTime={residency.verifiedAt}>
                            {formatDateTime(residency.verifiedAt)}
                        </time>
                    ) : (
                        pending
                    )}
                </Fact>
                <Fact label="Verified by" wide>
                    {residency ? (
                        <span className="flex items-center gap-2">
                            <Avatar
                                name={residency.verifiedBy}
                                size="xs"
                                decorative
                            />
                            <span className="min-w-0">
                                {residency.verifiedBy}
                            </span>
                        </span>
                    ) : (
                        pending
                    )}
                </Fact>
            </dl>
            {children}
        </SectionCard>
    );
}

export function DataRetentionCard({ children }: { children: React.ReactNode }) {
    return (
        <SectionCard
            title="Data Retention"
            description="Set how long different types of data are kept"
        >
            {children}
        </SectionCard>
    );
}

export function ConsentWithdrawalCard({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <SectionCard
            title="Consent Withdrawal Handling"
            description="Default action when a data subject withdraws consent"
        >
            {children}
        </SectionCard>
    );
}

export function ExportFormatCard({ children }: { children: React.ReactNode }) {
    return (
        <SectionCard
            title="NDPR Audit Export Format"
            description="Select the format for regulatory audit reports"
        >
            {children}
        </SectionCard>
    );
}
