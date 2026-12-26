"use client";

import * as React from "react";
import { BadgeDollarSignIcon, PlusIcon } from "lucide-react";

import type { DataTableColumn } from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import {
    PersonCell,
    StatusBadge,
} from "@/features/finance/components/FinanceBits";
import {
    FinanceTable,
    type FinanceTab,
} from "@/features/finance/components/FinanceTable";
import { PayBandDialog } from "@/features/finance/components/pay-bands/PayBandDialog";
import { PAY_BAND_STATUS } from "@/features/finance/components/pay-bands/payBandStatus";
import { FINANCE_ADMIN } from "@/features/finance/stubs/people";
import {
    PAY_BANDS_STUB,
    type PayBand,
} from "@/features/finance/stubs/payBands";
import { Can } from "@/features/permissions/components/Can";
import { formatDate, formatMoney, formatTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const TABS: FinanceTab<PayBand>[] = [
    { value: "all", label: "All" },
    { value: "active", label: "Active", match: b => b.status === "ACTIVE" },
    {
        value: "archived",
        label: "Archived",
        match: b => b.status === "ARCHIVED",
    },
];

const columns: DataTableColumn<PayBand>[] = [
    {
        id: "name",
        header: "Pay Band",
        cell: b => <span className="font-medium">{b.name}</span>,
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "createdBy",
        header: "Created By",
        cell: b => (
            <PersonCell
                name={b.createdBy.name}
                avatarUrl={b.createdBy.avatarUrl}
            />
        ),
    },
    {
        id: "rate",
        header: "Hourly Rate",
        cell: b => formatMoney(b.hourlyRate),
        className: "whitespace-nowrap",
    },
    {
        id: "types",
        header: "Applicable Staff Types",
        cell: b => b.staffTypes.join(", "),
        className: "min-w-44",
    },
    {
        id: "effective",
        header: "Effective Date",
        cell: b => formatDate(b.effectiveFrom),
        className: "whitespace-nowrap",
    },
    {
        id: "updated",
        header: "Timestamp",
        cell: b => formatTime(b.updatedAt),
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Status",
        cell: b => <StatusBadge status={b.status} styles={PAY_BAND_STATUS} />,
    },
];

/**
 * Pay Bands (spec 0010): band totals, the bands, and Add Pay Band. UI only:
 * a new band is kept on this page until the endpoint exists.
 */
export function PayBandsScreen() {
    // STUB: becomes the pay bands query; new bands are kept locally.
    const [rows, setRows] = React.useState<PayBand[]>(PAY_BANDS_STUB);
    const [addOpen, setAddOpen] = React.useState(false);

    const active = rows.filter(b => b.status === "ACTIVE");
    const covered = new Set(active.flatMap(b => b.staffTypes)).size;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Pay Bands"
                description="Configure hourly pay rates and link pay bands to staff types to ensure accurate carer earnings calculations."
                actions={
                    <Can permission="FINANCE.write">
                        <Button size="lg" onClick={() => setAddOpen(true)}>
                            <PlusIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            Pay Band
                        </Button>
                    </Can>
                }
            />

            <MetricGroup>
                <MetricCard label="Total Pay Bands" value={rows.length} />
                <MetricCard label="Active Pay Bands" value={active.length} />
                <MetricCard label="Staff Types Covered" value={covered} />
            </MetricGroup>

            <FinanceTable
                label="Pay bands"
                prefix="bands"
                tabs={TABS}
                columns={columns}
                rows={rows}
                getRowId={b => b.id}
                getRowHref={b => `/finance/pay-bands/${b.id}`}
                getRowLabel={b => b.name}
                getDate={b => b.effectiveFrom}
                dateLabel="Effective date"
                empty={{
                    icon: BadgeDollarSignIcon,
                    title: "No pay bands yet",
                    text: "Add a pay band to set the hourly rate carers earn for each staff type.",
                }}
            />

            <PayBandDialog
                open={addOpen}
                onOpenChange={setAddOpen}
                onSave={async changes => {
                    // STUB: becomes the create pay band mutation.
                    await new Promise(resolve => setTimeout(resolve, 500));
                    const now = new Date().toISOString();
                    setRows(current => [
                        {
                            ...changes,
                            id: `band-new-${current.length + 1}`,
                            description: "",
                            carersAssigned: 0,
                            effectiveFrom: now,
                            status: "ACTIVE",
                            createdBy: {
                                name: FINANCE_ADMIN.name,
                                role: FINANCE_ADMIN.role,
                                avatarUrl: null,
                            },
                            updatedAt: now,
                        },
                        ...current,
                    ]);
                    notify.success(
                        "Pay band added",
                        `${changes.name} pays ${formatMoney(changes.hourlyRate)} per hour.`,
                    );
                }}
            />
        </div>
    );
}
