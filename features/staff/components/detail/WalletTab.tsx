"use client";

import * as React from "react";
import { addDays, getDay, parseISO } from "date-fns";
import { PencilIcon, PlusIcon, WalletIcon } from "lucide-react";

import { DetailGrid, SectionCard } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import { ToneText, wait } from "@/features/clinical/components/ClinicalBits";
import { Can } from "@/features/permissions/components/Can";
import {
    BankDetailsDialog,
    PayoutConfigDialog,
} from "@/features/staff/components/detail/WalletDialogs";
import { PAYOUT_DAYS } from "@/features/staff/stubs/catalog";
import type {
    BankAccount,
    PayoutConfig,
    StaffMember,
} from "@/features/staff/stubs/staff";
import { formatDate, formatMoney, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";

/** "••••••4821": only the last four digits are shown. */
const maskAccount = (number: string) => `••••••${number.slice(-4)}`;

/** STUB: the server works out the next payout; here, the next payout day on or after the start. */
function nextPayout(effectiveFrom: string, day: string) {
    const start = parseISO(effectiveFrom);
    const target = PAYOUT_DAYS.indexOf(day as (typeof PAYOUT_DAYS)[number]) + 1;
    const ahead = (target - getDay(start) + 7) % 7;
    return toIsoDate(addDays(start, ahead));
}

/** A not yet set up card body: a bold line, a muted paragraph, the action at the right. */
function NotSetUp({
    title,
    text,
    action,
}: {
    title: string;
    text: string;
    action: React.ReactNode;
}) {
    return (
        <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
                <p className="text-foreground text-base font-medium">{title}</p>
                <p className="text-muted-foreground text-sm">{text}</p>
            </div>
            <Can permission="CARE_STAFF.write">
                <div className="flex justify-end">{action}</div>
            </Can>
        </div>
    );
}

/**
 * The Wallets & Payouts tab: balances, wallet transactions, the payout
 * schedule and the bank account, each with its not set up state. UI only:
 * changes are kept on this page.
 */
export function WalletTab({
    person,
    onChange,
}: {
    person: StaffMember;
    onChange: (patch: Partial<StaffMember>) => void;
}) {
    const [bankOpen, setBankOpen] = React.useState(false);
    const [payoutOpen, setPayoutOpen] = React.useState(false);
    const { wallet, bank, payout } = person;

    return (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
            <div className="flex flex-col gap-6">
                <SectionCard title="Wallet">
                    <DetailGrid
                        columns={2}
                        items={[
                            {
                                label: "Total wallet balance",
                                value: formatMoney(wallet.total),
                            },
                            {
                                label: "Available balance",
                                value: formatMoney(wallet.available),
                            },
                            {
                                label: "Pending payouts",
                                value: formatMoney(wallet.pending),
                            },
                            {
                                label: "Total paid out",
                                value: formatMoney(wallet.paidOut),
                            },
                        ]}
                    />
                </SectionCard>

                <SectionCard title="Wallet transactions">
                    {person.transactions.length === 0 ? (
                        <EmptyState
                            icon={WalletIcon}
                            title="No transactions yet"
                            text="Earnings settlements and payouts will appear here once they’re recorded."
                        />
                    ) : (
                        <table className="w-full text-left">
                            <caption className="sr-only">
                                Wallet transactions
                            </caption>
                            <thead>
                                <tr className="border-border text-muted-foreground border-b text-xs font-medium">
                                    <th scope="col" className="h-11 pr-6">
                                        Date
                                    </th>
                                    <th scope="col" className="h-11 px-6">
                                        Description
                                    </th>
                                    <th scope="col" className="h-11 px-6">
                                        Amount
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {person.transactions.map(item => (
                                    <tr
                                        key={item.id}
                                        className="border-border text-foreground border-b last:border-b-0"
                                    >
                                        <td className="h-18 pr-6">
                                            {formatDate(item.date)}
                                        </td>
                                        <td className="h-18 px-6">
                                            {item.description}
                                        </td>
                                        <td className="h-18 px-6 tabular-nums">
                                            {formatMoney(item.amount)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </SectionCard>
            </div>

            <div className="flex flex-col gap-6">
                <SectionCard title="Payout configuration">
                    {payout ? (
                        <div className="flex flex-col gap-5">
                            <DetailGrid
                                columns={1}
                                items={[
                                    {
                                        label: "Payout frequency",
                                        value: payout.frequency,
                                    },
                                    { label: "Payout day", value: payout.day },
                                    {
                                        label: "Next payout date",
                                        value: formatDate(payout.nextPayoutOn),
                                    },
                                ]}
                            />
                            <Can permission="CARE_STAFF.write">
                                <div className="flex justify-end">
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => setPayoutOpen(true)}
                                    >
                                        <PencilIcon
                                            data-icon="inline-start"
                                            aria-hidden="true"
                                        />
                                        Edit configuration
                                    </Button>
                                </div>
                            </Can>
                        </div>
                    ) : (
                        <NotSetUp
                            title="Payouts not configured"
                            text="Add bank details and choose a payout schedule. Earnings can still accumulate, but no payouts will be attempted until the bank account is verified."
                            action={
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setPayoutOpen(true)}
                                >
                                    <PencilIcon
                                        data-icon="inline-start"
                                        aria-hidden="true"
                                    />
                                    Setup payouts
                                </Button>
                            }
                        />
                    )}
                </SectionCard>

                <SectionCard title="Bank account details">
                    {bank ? (
                        <div className="flex flex-col gap-5">
                            <DetailGrid
                                columns={1}
                                items={[
                                    {
                                        label: "Bank name",
                                        value: bank.bankName,
                                    },
                                    {
                                        label: "Account number",
                                        value: maskAccount(bank.accountNumber),
                                    },
                                    {
                                        label: "Account name",
                                        value: bank.accountName,
                                    },
                                    {
                                        label: "Account verification status",
                                        value: bank.verified ? (
                                            <ToneText tone="success">
                                                Verified
                                            </ToneText>
                                        ) : (
                                            <ToneText tone="warning">
                                                Not verified
                                            </ToneText>
                                        ),
                                    },
                                ]}
                            />
                            <Can permission="CARE_STAFF.write">
                                <div className="flex justify-end">
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => setBankOpen(true)}
                                    >
                                        <PencilIcon
                                            data-icon="inline-start"
                                            aria-hidden="true"
                                        />
                                        Edit bank details
                                    </Button>
                                </div>
                            </Can>
                        </div>
                    ) : (
                        <NotSetUp
                            title="No bank account detail added yet"
                            text="Add the carer's bank account details to enable payouts and receive settled earnings."
                            action={
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setBankOpen(true)}
                                >
                                    <PlusIcon
                                        data-icon="inline-start"
                                        aria-hidden="true"
                                    />
                                    Add bank details
                                </Button>
                            }
                        />
                    )}
                </SectionCard>
            </div>

            <BankDetailsDialog
                open={bankOpen}
                onOpenChange={setBankOpen}
                initial={bank}
                holderName={person.fullName}
                onSave={async (account: BankAccount) => {
                    await wait(600); // STUB: becomes the bank details mutation
                    onChange({ bank: account });
                    notify.success(
                        bank ? "Bank details updated" : "Bank details added",
                        `Payouts will go to ${account.bankName} ${maskAccount(account.accountNumber)}.`,
                    );
                }}
            />
            <PayoutConfigDialog
                open={payoutOpen}
                onOpenChange={setPayoutOpen}
                initial={payout}
                onSave={async input => {
                    await wait(600); // STUB: becomes the payout schedule mutation
                    const next: PayoutConfig = {
                        ...input,
                        nextPayoutOn: nextPayout(
                            input.effectiveFrom,
                            input.day,
                        ),
                    };
                    onChange({ payout: next });
                    notify.success(
                        "Payout configuration saved",
                        `${next.frequency} payouts on ${next.day}, next on ${formatDate(next.nextPayoutOn)}.`,
                    );
                }}
            />
        </div>
    );
}
