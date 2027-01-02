"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { BadgeDollarSignIcon, PlusIcon } from "lucide-react";

import {
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import {
    NOT_RECORDED,
    StateBadge,
    when,
} from "@/features/clinical/components/ClinicalBits";
import {
    ClinicalFigures,
    ClinicalList,
    ListBoundary,
    listParams,
    tabValues,
    type ClinicalTab,
} from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { financeQueries } from "@/features/finance/api/financeQueries";
import { PersonCell } from "@/features/finance/components/FinanceBits";
import { day, money } from "@/features/finance/components/FinanceKit";
import { PAY_BAND_STATUS } from "@/features/finance/components/financeStatus";
import { AddPayBandDialog } from "@/features/finance/components/pay-bands/PayBandDialog";
import { LIST_SIZE } from "@/features/finance/rules";
import type { PayBand, PayBandStatus } from "@/features/finance/types";
import { Can } from "@/features/permissions/components/Can";

const TABS: readonly ClinicalTab<PayBandStatus>[] = [
    { value: "all", label: "All" },
    { value: "active", label: "Active", status: "ACTIVE" },
    { value: "archived", label: "Archived", status: "ARCHIVED" },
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
        cell: b => <PersonCell name={b.createdByName || NOT_RECORDED} />,
    },
    {
        id: "rate",
        header: "Hourly Rate",
        cell: b => money(b.hourlyRate),
        className: "whitespace-nowrap",
    },
    {
        id: "types",
        header: "Applicable Staff Types",
        cell: b => b.staffTypes.map(({ name }) => name).join(", ") || "None",
        className: "min-w-44",
    },
    {
        id: "effective",
        header: "Effective Date",
        cell: b => day(b.effectiveDate),
        className: "whitespace-nowrap",
    },
    {
        id: "updated",
        header: "Timestamp",
        cell: b => when(b.updatedAt),
        className: "whitespace-nowrap",
    },
    {
        id: "status",
        header: "Status",
        cell: b => <StateBadge styles={PAY_BAND_STATUS} value={b.status} />,
    },
];

/** Pay Bands (spec 0010): the figures, every band, and Add Pay Band. */
export function PayBandsScreen() {
    const [addOpen, setAddOpen] = React.useState(false);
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
                        <AddPayBandDialog
                            open={addOpen}
                            onOpenChange={setAddOpen}
                        />
                    </Can>
                }
            />
            <ListBoundary label="pay bands">
                <PayBands />
            </ListBoundary>
        </div>
    );
}

function PayBands() {
    const params = useTableParams({
        prefix: "bands",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: {},
    });
    const search = useTableSearch(params);
    const summary = useQuery(financeQueries.payBandSummary());
    const list = useQuery(
        financeQueries.payBands(
            listParams(TABS, params, search.search, LIST_SIZE),
        ),
    );
    return (
        <>
            <RefreshNotice queries={[summary, list]} />
            <ClinicalFigures
                label="pay band figures"
                query={summary}
                figures={[
                    { label: "Total Pay Bands", value: s => s.total },
                    { label: "Active Pay Bands", value: s => s.active },
                    {
                        label: "Staff Types Covered",
                        value: s => s.staffTypesCovered,
                    },
                ]}
            />
            <ClinicalList
                label="Pay bands"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search pay bands"
                tabs={TABS}
                pageSize={LIST_SIZE}
                columns={columns}
                getRowId={row => row.id}
                getRowHref={row =>
                    `/finance/pay-bands/${encodeURIComponent(row.id)}`
                }
                empty={{
                    icon: BadgeDollarSignIcon,
                    title: "No pay bands yet",
                    text: "Add a pay band to set the hourly rate carers earn for each staff type.",
                }}
            />
        </>
    );
}
