"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { DownloadIcon } from "lucide-react";

import {
    useTableParams,
    useTableSearch,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { NOT_RECORDED } from "@/features/clinical/components/ClinicalBits";
import {
    ClinicalFigures,
    ClinicalList,
    ListBoundary,
    listParams,
    tabValues,
    type ClinicalTab,
} from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import {
    trainingMutations,
    trainingQueries,
} from "@/features/training/api/trainingQueries";
import {
    STAFF_FILTERS,
    StaffTypeFilter,
} from "@/features/training/components/StaffTypeFilter";
import {
    HeaderText,
    LIST_HEADER,
    MATRIX_PATH,
    NAME_MISSING,
    PlainBadge,
} from "@/features/training/components/TrainingBits";
import { BookOpenSolidIcon } from "@/features/training/icons";
import {
    complianceBadges,
    percentText,
} from "@/features/training/trainingLabels";
import type { MatrixRow, MatrixStatus } from "@/features/training/types";
import { downloadBlob } from "@/lib/csv";
import { notify } from "@/lib/notify";

const TABS: readonly ClinicalTab<MatrixStatus>[] = [
    { value: "all", label: "All" },
    { value: "compliant", label: "Fully compliant", status: "COMPLIANT" },
    { value: "overdue", label: "Overdue", status: "OVERDUE" },
    { value: "expiring", label: "Expiring", status: "EXPIRING" },
    { value: "in-progress", label: "In progress", status: "IN_PROGRESS" },
];

const PAGE_SIZE = 6; // two full rows of cards
const CARD = {
    className: "rounded-lg shadow-none",
    labelClassName: "text-base leading-[normal] font-normal",
};

/**
 * Training Matrix & Compliance Dashboard (spec 0030, Figma nodes 4458:37923
 * and 4458:38052): four figures and a card for each carer.
 */
export function MatrixScreen() {
    return (
        <ListBoundary label="the training matrix">
            <Matrix />
        </ListBoundary>
    );
}

function Matrix() {
    const params = useTableParams({
        prefix: "matrix",
        tabs: tabValues(TABS),
        sortableFields: [],
        filters: STAFF_FILTERS,
    });
    const search = useTableSearch(params);
    const { staff } = params.filters;
    const filtersFor = (words: string) => {
        const { page, size, ...filters } = {
            ...listParams(TABS, params, words, PAGE_SIZE),
            ...(staff ? { staffTypeId: staff } : {}),
        };
        return { filters, paging: { page, size } };
    };
    const { filters, paging } = filtersFor(search.search);

    const summary = useQuery(trainingQueries.matrixSummary());
    const list = useQuery(trainingQueries.matrix({ ...filters, ...paging }));
    const exporting = useMutation(trainingMutations.exportMatrix());

    const exportAll = () =>
        exporting.mutate(
            // The words in the box now, even before the list has caught up.
            filtersFor(search.draft.trim()).filters,
            {
                onSuccess: file => {
                    downloadBlob("training-matrix.csv", file);
                    notify.success(
                        "Training matrix exported",
                        "Check your downloads folder for the CSV file.",
                    );
                },
            },
        );

    return (
        <>
            <PageHeader
                className={LIST_HEADER}
                title="Training Matrix & Compliance Dashboard"
                description={
                    <HeaderText>
                        Monitor required course completions, track overdue
                        training across carer staff types, and export reports.
                    </HeaderText>
                }
                actions={
                    <Button
                        size="lg"
                        className="text-base font-semibold"
                        loading={exporting.isPending}
                        onClick={exportAll}
                    >
                        <DownloadIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                            className="size-6"
                        />
                        Export CSV
                    </Button>
                }
            />
            <RefreshNotice queries={[summary, list]} />
            <ClinicalFigures
                label="training figures"
                query={summary}
                figures={[
                    {
                        label: "Overall compliance rate",
                        // ASSUMED: 0 to 100, as in Finance and Reports.
                        value: s =>
                            s.overallCompliance == null
                                ? null
                                : s.overallCompliance / 100,
                        format: "percent",
                        card: CARD,
                    },
                    {
                        label: "Overdue training",
                        value: s => s.overdue,
                        card: CARD,
                    },
                    {
                        label: "Expiring soon",
                        value: s => s.expiringSoon,
                        card: CARD,
                    },
                    {
                        label: "Required courses mapped",
                        value: s => s.requiredCourses,
                        card: CARD,
                    },
                ]}
            />
            <ClinicalList
                label="Carers"
                query={list}
                params={params}
                search={search}
                searchPlaceholder="Search carers"
                tabs={TABS}
                tabsLabel="Compliance status"
                pageSize={PAGE_SIZE}
                filters={
                    <StaffTypeFilter params={params} title="Filter carers" />
                }
                getRowId={row =>
                    row.carerId ?? `${row.carerName}-${row.staffTypeName}`
                }
                renderCard={row => <CarerCard row={row} />}
                empty={{
                    icon: BookOpenSolidIcon,
                    title: "No training matrix available yet",
                    text: "Create a course to define required courses and competency expectations for each staff type.",
                }}
            />
        </>
    );
}

const CARD_CLASS =
    "border-border bg-card flex w-full min-w-0 flex-col gap-4 rounded-xl border p-4";

/** One carer, a link to their training record when the API sends an id. */
function CarerCard({ row }: { row: MatrixRow }) {
    const content = (
        <>
            <span className="flex flex-wrap gap-3">
                {complianceBadges(row).map(badge => (
                    <PlainBadge key={badge.label} tone={badge.tone}>
                        {badge.label}
                    </PlainBadge>
                ))}
            </span>
            <span className="flex min-w-0 flex-col gap-2">
                <span className="text-foreground truncate text-lg leading-[normal] font-bold">
                    {row.carerName || NAME_MISSING}
                </span>
                <span className="text-muted-foreground text-sm leading-[normal]">
                    {row.staffTypeName || NOT_RECORDED}
                </span>
            </span>
            <span className="flex items-center justify-between gap-4 text-sm leading-[normal]">
                <span className="flex flex-col gap-1">
                    <span className="text-muted-foreground">
                        Compliance rate
                    </span>
                    <span className="text-foreground font-medium">
                        {row.compliancePercent == null
                            ? "No required courses"
                            : percentText(row.compliancePercent)}
                    </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                    <span className="text-muted-foreground">
                        Completed courses
                    </span>
                    <span className="text-foreground font-medium">
                        {`${row.completed}/${row.required}`}
                    </span>
                </span>
            </span>
        </>
    );
    if (!row.carerId) return <div className={CARD_CLASS}>{content}</div>;
    return (
        <Link
            href={`${MATRIX_PATH}/${encodeURIComponent(row.carerId)}`}
            className={`${CARD_CLASS} hover:border-input-hover focus-ring transition-colors`}
        >
            {content}
        </Link>
    );
}
