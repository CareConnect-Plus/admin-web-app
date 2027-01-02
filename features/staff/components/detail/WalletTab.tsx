"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PencilIcon, WalletIcon } from "lucide-react";

import { SelectField } from "@/components/form/select-field";
import { ClashDialog } from "@/components/patterns/dialogs";
import { DetailGrid, SectionCard } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import {
    NOT_RECORDED,
    StateBadge,
    ToneText,
} from "@/features/clinical/components/ClinicalBits";
import { SimpleTable, period } from "@/features/finance/components/FinanceKit";
import { PAYOUT_STATUS } from "@/features/finance/components/financeStatus";
import { refusedBy } from "@/features/finance/lib/act";
import {
    DialogForm,
    FormDialog,
    NO_CHANGES,
} from "@/features/patients/components/FormDialog";
import { wordOf } from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import { staffApi } from "@/features/staff/api/staffApi";
import {
    askAgain,
    showWallet,
    staffMutations,
    staffQueries,
} from "@/features/staff/api/staffQueries";
import {
    FormAlert,
    StaffPart,
    dayOr,
} from "@/features/staff/components/StaffBits";
import { FREQUENCY_LABEL } from "@/features/staff/components/staffStatus";
import { usePayoutFrequencyController } from "@/features/staff/hooks/usePayoutFrequencyController";
import { NO_BANK_ACCOUNT } from "@/features/staff/lib/refusals";
import { newestPayouts } from "@/features/staff/lib/staffRecords";
import {
    PAYOUT_FREQUENCIES,
    type Bank,
    type PayoutFrequency,
    type StaffDetail,
    type Wallet,
} from "@/features/staff/types";
import { useClash } from "@/hooks/useClash";
import { formatMoney, humanizeEnum } from "@/lib/format";
import { notify } from "@/lib/notify";
import { checkClash, sendOnce, type SaveResult } from "@/lib/saving";

/** Wallets & Payouts, for carers only (spec 0012 AC-21, AC-22). */
export function WalletTab({ person }: { person: StaffDetail }) {
    const { id } = person.staff;
    const query = useQuery(staffQueries.wallet(id));
    return (
        <StaffPart query={query} label="the wallet">
            {wallet => <WalletCards id={id} wallet={wallet} />}
        </StaffPart>
    );
}

function WalletCards({ id, wallet }: { id: string; wallet: Wallet }) {
    const { payouts, currency } = wallet;
    /** A missing amount is never shown as zero. */
    const money = (value: number | null | undefined) =>
        typeof value === "number"
            ? formatMoney(value, currency || undefined)
            : NOT_RECORDED;
    return (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
            <div className="flex min-w-0 flex-col gap-6">
                <SectionCard title="Wallet">
                    <DetailGrid
                        columns={2}
                        items={[
                            {
                                label: "Total earned",
                                value: money(wallet.totalEarned),
                            },
                            {
                                label: "Available balance",
                                value: money(wallet.available),
                            },
                            {
                                label: "Pending payouts",
                                value: money(wallet.pending),
                            },
                            { label: "On hold", value: money(wallet.onHold) },
                            {
                                label: "Total paid out",
                                value: money(wallet.paidOut),
                            },
                        ]}
                    />
                </SectionCard>

                <SectionCard title="Payout history">
                    {payouts.length === 0 ? (
                        <EmptyState
                            icon={WalletIcon}
                            title="No payouts yet"
                            text="Payouts appear here once they are recorded."
                        />
                    ) : (
                        <SimpleTable
                            label="Payout history"
                            headers={[
                                "Reference",
                                "Period",
                                "Amount",
                                "Status",
                            ]}
                            numeric={[2]}
                            rows={newestPayouts(payouts).map(payout => ({
                                id: payout.id,
                                cells: [
                                    payout.reference,
                                    period(
                                        payout.periodStart,
                                        payout.periodEnd,
                                    ),
                                    <span
                                        key="amount"
                                        className="whitespace-nowrap tabular-nums"
                                    >
                                        {money(payout.amount)}
                                    </span>,
                                    <span
                                        key="status"
                                        className="flex flex-col items-start gap-1"
                                    >
                                        <StateBadge
                                            styles={PAYOUT_STATUS}
                                            value={payout.status}
                                        />
                                        {payout.failureReason && (
                                            <span className="text-muted-foreground text-xs">
                                                {payout.failureReason}
                                            </span>
                                        )}
                                    </span>,
                                ],
                            }))}
                        />
                    )}
                </SectionCard>
            </div>

            <div className="flex flex-col gap-6">
                <FrequencyCard id={id} wallet={wallet} />
                <BankCard bank={wallet.bank ?? null} />
            </div>
        </div>
    );
}

/** Read only: a carer adds and changes their own account in the app. */
function BankCard({ bank }: { bank: Bank | null }) {
    return (
        <SectionCard title="Bank account details">
            {bank ? (
                <DetailGrid
                    columns={1}
                    items={[
                        {
                            label: "Bank name",
                            value: bank.bankName || NOT_RECORDED,
                        },
                        {
                            label: "Account number",
                            value: bank.accountMasked || NOT_RECORDED,
                        },
                        {
                            label: "Account name",
                            value: bank.accountName || NOT_RECORDED,
                        },
                        {
                            label: "Account verification status",
                            value: (
                                // ASSUMED: the word for a checked account.
                                <ToneText
                                    tone={
                                        bank.status === "VERIFIED"
                                            ? "success"
                                            : "warning"
                                    }
                                >
                                    {humanizeEnum(bank.status)}
                                </ToneText>
                            ),
                        },
                    ]}
                />
            ) : (
                <div className="flex flex-col gap-1">
                    <p className="text-foreground text-base font-medium">
                        No bank account yet
                    </p>
                    <p className="text-muted-foreground text-sm">
                        The carer adds their bank account in the app.
                    </p>
                </div>
            )}
        </SectionCard>
    );
}

function FrequencyCard({ id, wallet }: { id: string; wallet: Wallet }) {
    const [open, setOpen] = React.useState(false);
    const { bank } = wallet;
    return (
        <SectionCard title="Payout configuration">
            {bank ? (
                <>
                    <DetailGrid
                        columns={1}
                        items={[
                            {
                                label: "Payout frequency",
                                value: bank.payoutFrequency
                                    ? wordOf(
                                          FREQUENCY_LABEL,
                                          bank.payoutFrequency,
                                      )
                                    : "Not set",
                            },
                            {
                                label: "Next payout date",
                                value: dayOr(wallet.nextPayoutOn),
                            },
                        ]}
                    />
                    <Can permission="CARE_STAFF.write">
                        <div className="flex justify-end">
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setOpen(true)}
                            >
                                <PencilIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                                Change frequency
                            </Button>
                        </div>
                    </Can>
                </>
            ) : (
                <div className="flex flex-col gap-1">
                    <p className="text-foreground text-base font-medium">
                        Payouts are not set up
                    </p>
                    <p className="text-muted-foreground text-sm">
                        You can choose how often payouts run once the carer adds
                        a bank account.
                    </p>
                </div>
            )}
            {/* Outside the card's two states, so a refusal stays readable. */}
            <FormDialog
                open={open}
                onOpenChange={setOpen}
                title="Change Payout Frequency"
                description="Choose how often this carer’s earnings are paid out."
            >
                <FrequencyForm
                    id={id}
                    now={bank?.payoutFrequency ?? null}
                    onDone={() => setOpen(false)}
                />
            </FormDialog>
        </SectionCard>
    );
}

const FREQUENCY_OPTIONS = PAYOUT_FREQUENCIES.map(frequency => ({
    value: frequency as string,
    label: FREQUENCY_LABEL[frequency],
}));

function FrequencyForm({
    id,
    now,
    onDone,
}: {
    id: string;
    now: PayoutFrequency | null;
    onDone: () => void;
}) {
    const queryClient = useQueryClient();
    const clash = useClash();
    const changing = useMutation(
        staffMutations.setPayoutFrequency(queryClient, id),
    );
    // What the form opened with. A refresh never replaces what was chosen.
    const [opened, setOpened] = React.useState({ frequency: now, version: 0 });

    const save = async (frequency: PayoutFrequency): Promise<SaveResult> => {
        const newest = await checkClash({
            read: () => staffApi.wallet(id),
            found: ({ bank }) => {
                if (!bank) return "reload";
                return (bank.payoutFrequency ?? null) === opened.frequency
                    ? "none"
                    : "ask";
            },
            ask: clash.ask,
            reload: latest => {
                void showWallet(queryClient, id, latest);
                if (!latest.bank) onDone();
                else {
                    const next = latest.bank.payoutFrequency ?? null;
                    setOpened(({ version }) => ({
                        frequency: next,
                        version: version + 1,
                    }));
                }
            },
        });
        if (!newest) return "kept";
        const result = await sendOnce(
            () =>
                refusedBy(NO_BANK_ACCOUNT, () =>
                    changing.mutateAsync(frequency),
                ),
            () => askAgain(queryClient),
            { money: true },
        );
        if (result === "saved") {
            notify.success(
                "Payout frequency changed",
                `Payouts now run ${FREQUENCY_LABEL[frequency].toLowerCase()}.`,
            );
            onDone();
        } else if (typeof result === "object") askAgain(queryClient);
        return result;
    };

    return (
        <>
            <FrequencyFields
                key={opened.version}
                opened={opened.frequency}
                onSave={save}
            />
            <ClashDialog
                {...clash.dialog}
                reloadText="The bank account was removed after you opened this, so the frequency can no longer be changed. Reload to see the wallet as it is now."
            />
        </>
    );
}

function FrequencyFields({
    opened,
    onSave,
}: {
    opened: PayoutFrequency | null;
    onSave: (frequency: PayoutFrequency) => Promise<SaveResult>;
}) {
    const { formik, refused, changed } = usePayoutFrequencyController({
        opened,
        onSave,
    });
    return (
        <DialogForm
            formik={formik}
            submitLabel="Save Changes"
            blocked={changed ? null : NO_CHANGES}
        >
            <FormAlert>{refused}</FormAlert>
            <SelectField
                label="Payout Frequency"
                placeholder="Select frequency"
                required
                options={FREQUENCY_OPTIONS}
                field={formik.getFieldProps("frequency")}
                meta={formik.getFieldMeta("frequency")}
                helpers={formik.getFieldHelpers("frequency")}
            />
        </DialogForm>
    );
}
