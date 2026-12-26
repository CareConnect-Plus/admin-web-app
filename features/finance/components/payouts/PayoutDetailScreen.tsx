"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { WalletIcon } from "lucide-react";

import {
    DetailGrid,
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    AuditList,
    NotYet,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import { PAYOUT_STATUS } from "@/features/finance/components/payouts/payoutStatus";
import { findPayout, type Payout } from "@/features/finance/stubs/payouts";
import { Can } from "@/features/permissions/components/Can";
import { formatDateTime, formatMoney } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Finance", href: "/finance", icon: WalletIcon },
    { label: "Payouts", href: "/finance/payouts" },
    { label: "Payout detail" },
];

/**
 * One carer payout (spec 0010): the payout, the bank account it goes to,
 * the transfer and its activity. UI only.
 */
export function PayoutDetailScreen({ payoutRef }: { payoutRef: string }) {
    const payout = findPayout(payoutRef); // STUB: becomes the payout query
    if (!payout) notFound();
    return <PayoutDetail p={payout} />;
}

function PayoutDetail({ p }: { p: Payout }) {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={p.carer.name}
                titleAddon={
                    <StatusBadge status={p.status} styles={PAYOUT_STATUS} />
                }
                description={`${p.carer.role} · ${p.carer.staffId}`}
                breadcrumb={BREADCRUMB}
                actions={
                    <Link
                        href="/users" // STUB: the carer wallet page does not exist yet
                        className={buttonVariants({ size: "lg" })}
                    >
                        <WalletIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                        />
                        View Carer’s Wallet
                    </Link>
                }
            />

            {p.failure && (
                <Alert
                    tone="danger"
                    title={p.failure.title}
                    action={
                        <Can permission="FINANCE.write">
                            <Button
                                variant="secondary"
                                onClick={() =>
                                    // STUB: no Figma flow yet for editing bank details.
                                    notify.info(
                                        "Coming soon",
                                        "Updating a carer’s bank details will be available soon.",
                                    )
                                }
                            >
                                Update bank details
                            </Button>
                        </Can>
                    }
                >
                    {p.failure.body}
                </Alert>
            )}
            {p.status === "DISPUTED" && (
                <Alert
                    tone="warning"
                    title={`Payout on hold · ${formatMoney(p.amount)}`}
                >
                    A settlement in this payout is disputed. The transfer stays
                    on hold until the dispute is resolved.
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Payout information">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Payout amount",
                                    value: formatMoney(p.amount),
                                },
                                { label: "Payout reference", value: p.ref },
                                { label: "Payout method", value: p.method },
                                { label: "Payout schedule", value: p.schedule },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Bank account details">
                        {p.bank ? (
                            <DetailGrid
                                columns={2}
                                items={[
                                    { label: "Bank name", value: p.bank.name },
                                    {
                                        label: "Account number",
                                        value: `*******${p.bank.last4}`,
                                    },
                                    {
                                        label: "Account name",
                                        value: p.bank.accountName,
                                    },
                                ]}
                            />
                        ) : (
                            <p className="text-muted-foreground text-sm">
                                No account on file. The payout is sent once the
                                carer adds a bank account.
                            </p>
                        )}
                    </SectionCard>
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Transfer details">
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Transfer reference",
                                    value: p.transferRef,
                                },
                                {
                                    label: "Initiated at",
                                    value: formatDateTime(p.initiatedAt),
                                },
                                {
                                    label: "Processed at",
                                    value: p.processedAt ? (
                                        formatDateTime(p.processedAt)
                                    ) : (
                                        <NotYet label="Not processed yet" />
                                    ),
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Activity log">
                        <AuditList
                            items={p.activity.map(entry => ({
                                title: entry.title,
                                at: formatDateTime(entry.at),
                            }))}
                        />
                    </SectionCard>
                </div>
            </div>
        </div>
    );
}
