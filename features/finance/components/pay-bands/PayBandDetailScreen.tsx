"use client";

import * as React from "react";
import { notFound } from "next/navigation";
import { ArchiveIcon, PencilIcon, WalletIcon } from "lucide-react";

import { AvatarStack } from "@/components/patterns/avatar-stack";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import { PayBandDialog } from "@/features/finance/components/pay-bands/PayBandDialog";
import { PAY_BAND_STATUS } from "@/features/finance/components/pay-bands/payBandStatus";
import { STAFF_PEOPLE } from "@/features/finance/stubs/people";
import { findPayBand, type PayBand } from "@/features/finance/stubs/payBands";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Finance", href: "/finance", icon: WalletIcon },
    { label: "Pay bands", href: "/finance/pay-bands" },
    { label: "Pay band detail" },
];

type RateChange = {
    rate: number;
    effectiveFrom: string;
    current: boolean;
};

/** A past rate reads Superseded; the current one shows the band's status. */
const RATE_STATUS = {
    ...PAY_BAND_STATUS,
    SUPERSEDED: { label: "Superseded", tone: "neutral" },
} as const;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * One pay band (spec 0010): its rate and staff types, the rate history, the
 * carers on it and how earnings use it. Edit and Archive change it locally.
 * UI only.
 */
export function PayBandDetailScreen({ id }: { id: string }) {
    const initial = findPayBand(id); // STUB: becomes the pay band query
    if (!initial) notFound();
    return <PayBandDetail initial={initial} />;
}

function PayBandDetail({ initial }: { initial: PayBand }) {
    // STUB: the server's record after each change, kept locally.
    const [band, setBand] = React.useState(initial);
    const [history, setHistory] = React.useState<RateChange[]>([
        {
            rate: initial.hourlyRate,
            effectiveFrom: initial.effectiveFrom,
            current: true,
        },
    ]);
    const [editOpen, setEditOpen] = React.useState(false);
    const [archiveOpen, setArchiveOpen] = React.useState(false);

    const archived = band.status === "ARCHIVED";
    const types = band.staffTypes.join(" · ");
    const exampleHours = 2;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={band.name}
                titleAddon={
                    <StatusBadge
                        status={band.status}
                        styles={PAY_BAND_STATUS}
                    />
                }
                description={types}
                breadcrumb={BREADCRUMB}
                actions={
                    <Can permission="FINANCE.write">
                        {!archived && (
                            <Button
                                variant="secondary"
                                size="lg"
                                onClick={() => setArchiveOpen(true)}
                            >
                                <ArchiveIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                                Archive
                            </Button>
                        )}
                        <Button size="lg" onClick={() => setEditOpen(true)}>
                            <PencilIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            Edit
                        </Button>
                    </Can>
                }
            />

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Pay band overview">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Hourly rate (NGN)",
                                    value: (
                                        <span className="font-semibold">
                                            {`${formatMoney(band.hourlyRate)} / hour`}
                                        </span>
                                    ),
                                },
                                {
                                    label: "Applicable staff types",
                                    value: types,
                                },
                                {
                                    label: "Effective date",
                                    value: formatDate(band.effectiveFrom),
                                },
                                {
                                    label: "Created by",
                                    value: `${band.createdBy.name} · ${band.createdBy.role}`,
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Rate history">
                        <table className="w-full border-collapse text-left text-sm">
                            <caption className="sr-only">Rate history</caption>
                            <thead>
                                <tr className="text-muted-foreground border-border border-b text-xs">
                                    <th
                                        scope="col"
                                        className="py-3 pr-4 font-medium"
                                    >
                                        Hourly Rate
                                    </th>
                                    <th
                                        scope="col"
                                        className="py-3 pr-4 font-medium"
                                    >
                                        Effective Date
                                    </th>
                                    <th
                                        scope="col"
                                        className="py-3 font-medium"
                                    >
                                        Status
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {history.map(change => (
                                    <tr
                                        key={`${change.rate}-${change.effectiveFrom}`}
                                        className="border-border text-foreground border-b last:border-b-0"
                                    >
                                        <td className="py-5 pr-4 tabular-nums">
                                            {formatMoney(change.rate)}
                                        </td>
                                        <td className="py-5 pr-4">
                                            {formatDate(change.effectiveFrom)}
                                        </td>
                                        <td className="py-5">
                                            <StatusBadge
                                                status={
                                                    change.current
                                                        ? band.status
                                                        : "SUPERSEDED"
                                                }
                                                styles={RATE_STATUS}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </SectionCard>
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Assigned staff">
                        <div className="flex flex-col gap-2">
                            <span className="text-foreground text-2xl font-bold tabular-nums">
                                {formatNumber(band.carersAssigned)}
                            </span>
                            <span className="text-subtle-foreground text-sm">
                                {band.carersAssigned === 1
                                    ? "carer assigned to this pay band"
                                    : "carers assigned to this pay band"}
                            </span>
                        </div>
                        {band.carersAssigned > 0 && (
                            <AvatarStack
                                max={5}
                                total={band.carersAssigned}
                                people={STAFF_PEOPLE.map(person => ({
                                    fullName: person.name,
                                    avatarUrl: person.avatarUrl,
                                }))} // STUB: becomes the band's carers
                            />
                        )}
                    </SectionCard>

                    <SectionCard title="Earnings policy">
                        <p className="text-foreground text-sm font-semibold">
                            Hourly rate × min(hours elapsed, subscription visit
                            duration limit)
                        </p>
                        <p className="text-subtle-foreground text-sm">
                            {`Example: 3 hours elapsed · ${exampleHours}-hour limit`}
                            <br />
                            {`${formatMoney(band.hourlyRate)} × ${exampleHours} hours = ${formatMoney(band.hourlyRate * exampleHours)}`}
                        </p>
                        <p className="text-muted-foreground text-xs">
                            Rate changes take effect from their configured date.
                            Settled earnings remain unchanged.
                        </p>
                    </SectionCard>
                </div>
            </div>

            <PayBandDialog
                open={editOpen}
                onOpenChange={setEditOpen}
                band={band}
                onSave={async changes => {
                    await wait(500); // STUB: becomes the update pay band mutation
                    const now = new Date().toISOString();
                    if (changes.hourlyRate !== band.hourlyRate) {
                        setHistory(current => [
                            {
                                rate: changes.hourlyRate,
                                effectiveFrom: now,
                                current: true,
                            },
                            ...current.map(c => ({ ...c, current: false })),
                        ]);
                    }
                    setBand(current => ({
                        ...current,
                        ...changes,
                        effectiveFrom:
                            changes.hourlyRate !== current.hourlyRate
                                ? now
                                : current.effectiveFrom,
                        updatedAt: now,
                    }));
                    notify.success(
                        "Pay band updated",
                        `${changes.name} is saved.`,
                    );
                }}
            />

            <ConfirmDialog
                open={archiveOpen}
                onOpenChange={setArchiveOpen}
                tone="warning"
                title={`Archive ${band.name}?`}
                description={
                    band.carersAssigned > 0
                        ? `${formatNumber(band.carersAssigned)} carers are on this band. Their settled earnings stay as they are; move them to another band before their next visit.`
                        : "No carers are on this band. You can no longer assign it once it is archived."
                }
                confirmLabel="Archive Pay Band"
                onConfirm={async () => {
                    await wait(500); // STUB: becomes the archive pay band mutation
                    setBand(current => ({ ...current, status: "ARCHIVED" }));
                    notify.success(
                        "Pay band archived",
                        `${band.name} is archived.`,
                    );
                }}
            />
        </div>
    );
}
