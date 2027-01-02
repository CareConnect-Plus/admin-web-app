"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";

import { DateRangeField } from "@/components/form/date-range-field";
import { SelectField } from "@/components/form/select-field";
import {
    DataTable,
    FiltersPopover,
    Pagination,
    SegmentTabs,
    tableFilter,
    TableSearch,
    toTableStatus,
    useTableParams,
    useTableSearch,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import {
    AccessDeniedState,
    EmptyState,
    QueryErrorState,
} from "@/components/patterns/states";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { announcementsQueries } from "@/features/announcements/api/announcementsQueries";
import {
    AnnouncementBadge,
    missing,
} from "@/features/announcements/components/AnnouncementBadge";
import { ComposeAnnouncementSheet } from "@/features/announcements/components/ComposeAnnouncementSheet";
import { MegaphoneSolidIcon } from "@/features/announcements/icons";
import { DELIVERY_LABELS, optionsOf } from "@/features/announcements/labels";
import type {
    Announcement,
    AnnouncementStatus,
} from "@/features/announcements/types";
import { Can } from "@/features/permissions/components/Can";
import { isAccessDenied } from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";

const PAGE_SIZE = 10;

const TABS = [
    { value: "all", label: "All" },
    { value: "sent", label: "Sent" },
    { value: "scheduled", label: "Scheduled" },
    { value: "draft", label: "Draft" },
] as const;

const STATUS_BY_TAB: Record<
    (typeof TABS)[number]["value"],
    AnnouncementStatus | null
> = { all: null, sent: "SENT", scheduled: "SCHEDULED", draft: "DRAFT" };

const FILTERS = {
    delivery: tableFilter.oneOf(["IN_APP", "EMAIL", "BOTH"]),
    written: tableFilter.isoDateRange(),
};

/** The Figma card: 20px padding with its border, a 16px label, natural line heights. */
const CARD = {
    className: "p-4.75 shadow-xs",
    labelClassName: "text-base leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
    hintClassName: "leading-[normal]",
};

/** 14px headers. With the table's borders, 42px makes the Figma's 44px header. */
const CELL = "h-10.5 text-sm";

/** The Figma sets this table's cells at 16px. */
const CellText = ({ children }: { children: React.ReactNode }) => (
    <span className="block text-base leading-5.25 font-normal">{children}</span>
);

const COLUMNS: DataTableColumn<Announcement>[] = [
    {
        id: "title",
        header: "Announcement",
        cell: a => <CellText>{a.title}</CellText>,
        rowLink: true,
        className: `${CELL} min-w-58`,
    },
    {
        id: "target",
        header: "Target",
        cell: a => <CellText>{a.audienceLabel ?? missing}</CellText>,
        className: `${CELL} min-w-46`,
    },
    {
        id: "delivery",
        header: "Delivery",
        // The Figma shortens "In-App & Email" to "Both" in this table.
        cell: a => (
            <CellText>
                {a.delivery === "BOTH"
                    ? "Both"
                    : a.delivery
                      ? DELIVERY_LABELS[a.delivery]
                      : missing}
            </CellText>
        ),
        className: `${CELL} whitespace-nowrap`,
    },
    {
        id: "createdAt",
        header: "Timestamp (WAT)",
        cell: a => <CellText>{formatDateTime(a.createdAt)}</CellText>,
        className: `${CELL} whitespace-nowrap`,
    },
    {
        id: "createdBy",
        header: "Sent By",
        cell: a => (
            <span className="flex items-center gap-3">
                <Avatar name={a.createdByName ?? ""} size="md" decorative />
                <span className="min-w-0">
                    <span className="block text-base leading-5.25 font-medium">
                        {a.createdByName ?? missing}
                    </span>
                    <span className="text-muted-foreground block text-sm leading-4.5 font-normal">
                        {a.createdByRole}
                    </span>
                </span>
            </span>
        ),
        className: `${CELL} min-w-58`,
    },
    {
        id: "status",
        header: "Status",
        cell: a => <AnnouncementBadge status={a.status} />,
        className: `${CELL} whitespace-nowrap`,
    },
];

const FIGURES = [
    {
        key: "total",
        label: "Total announcement",
        hint: "All logged broadcasts",
    },
    { key: "sent", label: "Sent", hint: "Delivered broadcasts" },
    { key: "scheduled", label: "Scheduled", hint: "Queued for future send" },
] as const;

/** A failed refresh keeps the figures already shown, unless access was taken away. */
function AnnouncementFigures() {
    const query = useQuery(announcementsQueries.summary());
    if (query.isError && (!query.data || isAccessDenied(query.error)))
        return (
            <section
                aria-label="Announcement figures"
                className="border-border bg-card rounded-xl border"
            >
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="Could not load the announcement figures"
                    className="py-8"
                />
            </section>
        );
    return (
        <MetricGroup className="lg:grid-cols-3">
            {FIGURES.map(({ key, label, hint }) => (
                <MetricCard
                    key={key}
                    label={label}
                    hint={hint}
                    loading={query.isPending}
                    value={query.data?.[key] ?? null}
                    {...CARD}
                />
            ))}
        </MetricGroup>
    );
}

/**
 * Platform Announcements (spec 0026, Figma nodes 4604:122092 filled and
 * 4604:122029 empty): the figures, each announcement, and composing one. Reads
 * the URL, so it sits inside Suspense.
 */
export function AnnouncementsScreen() {
    const [open, setOpen] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const params = useTableParams({
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });
    const status = STATUS_BY_TAB[params.tab];
    const { delivery, written } = params.filters;
    const { draft, search, onChange, clear } = useTableSearch(params);
    const query = useQuery(
        announcementsQueries.list({
            ...(status ? { status } : {}),
            ...(search ? { search } : {}),
            ...(delivery ? { delivery } : {}),
            ...(written ? { written } : {}),
            page: params.page - 1,
            size: PAGE_SIZE,
        }),
    );
    const totalPages = query.data?.totalPages;
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);

    // A failed refresh keeps the rows already shown, as the figures do. The
    // busy bar marks a new page, not the silent refresh.
    const tableStatus = toTableStatus({
        ...query,
        isError: query.isError && query.data === undefined,
        isFetching:
            query.isFetching &&
            (query.isPlaceholderData || query.data === undefined),
    });
    const none =
        query.data?.totalItems === 0 &&
        !query.isPlaceholderData && // Those may be the last search's rows.
        !params.hasActiveFilters &&
        !search;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                titleRef={titleRef}
                className="[&_h1]:font-bold [&>div]:items-center"
                title="Platform Announcements"
                description={
                    <span className="block text-base leading-[normal]">
                        Broadcast maintenance windows, feature releases, and
                        compliance updates across tenants.
                    </span>
                }
                actions={
                    <Can permission="SYSTEM_CONFIGURATION.write">
                        <Button
                            size="lg"
                            className="gap-2 text-base font-semibold"
                            onClick={() => setOpen(true)}
                        >
                            <PlusIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                                className="size-6"
                            />
                            Compose Announcement
                        </Button>
                    </Can>
                }
            />
            <div className="flex flex-col gap-6">
                <AnnouncementFigures />
                {/* 23px, because the Figma's padding includes the border. */}
                <section
                    aria-label="Announcements"
                    className="border-border bg-card rounded-xl border p-5.75"
                >
                    <SegmentTabs
                        label="Announcement status"
                        tabs={TABS}
                        value={params.tab}
                        onValueChange={params.setTab}
                        actions={
                            <>
                                {/* ASSUMED: what the API's search looks at. */}
                                <TableSearch
                                    label="Search announcements"
                                    placeholder="Search by title"
                                    value={draft}
                                    onChange={onChange}
                                />
                                <FiltersPopover
                                    values={params.filters}
                                    defaults={params.defaultFilters}
                                    activeCount={params.activeFilterCount}
                                    onApply={params.setFilters}
                                    title="Filter announcements"
                                >
                                    {formik => (
                                        <>
                                            <SelectField
                                                label="Delivery"
                                                placeholder="Any delivery method"
                                                options={optionsOf(
                                                    DELIVERY_LABELS,
                                                )}
                                                field={formik.getFieldProps(
                                                    "delivery",
                                                )}
                                                meta={formik.getFieldMeta(
                                                    "delivery",
                                                )}
                                                helpers={formik.getFieldHelpers(
                                                    "delivery",
                                                )}
                                            />
                                            <DateRangeField
                                                label="Date written"
                                                field={formik.getFieldProps(
                                                    "written",
                                                )}
                                                meta={formik.getFieldMeta(
                                                    "written",
                                                )}
                                                helpers={formik.getFieldHelpers(
                                                    "written",
                                                )}
                                            />
                                        </>
                                    )}
                                </FiltersPopover>
                            </>
                        }
                    >
                        {query.isError && isAccessDenied(query.error) ? (
                            <AccessDeniedState />
                        ) : none ? (
                            <NoAnnouncements onCompose={() => setOpen(true)} />
                        ) : (
                            <DataTable
                                {...params.tableProps}
                                embedded
                                className="-mx-5.75"
                                label="Announcements"
                                columns={COLUMNS}
                                data={query.data?.items ?? []}
                                getRowId={a => a.id}
                                getRowHref={a => `/announcements/${a.id}`}
                                totalPages={totalPages ?? 0}
                                pageSize={PAGE_SIZE}
                                alwaysShowPagination
                                status={tableStatus}
                                onRetry={() => void query.refetch()}
                                empty={{
                                    icon: MegaphoneSolidIcon,
                                    title: "No announcements yet",
                                }}
                                hasActiveFilters={
                                    params.hasActiveFilters || search !== ""
                                }
                                onClearFilters={() => {
                                    clear();
                                    void params.clearAll();
                                }}
                                viewKey={`${params.viewKey}|${search}`}
                            />
                        )}
                    </SegmentTabs>
                </section>
            </div>

            <ComposeAnnouncementSheet
                open={open}
                onOpenChange={setOpen}
                returnFocusTo={titleRef}
            />
        </div>
    );
}

/** Nothing is written at all: the Figma draws it without the table's borders. */
function NoAnnouncements({ onCompose }: { onCompose: () => void }) {
    return (
        <div>
            <EmptyState
                size="panel"
                icon={MegaphoneSolidIcon}
                title="No announcements yet"
                text="Create your first platform announcement to share important updates, maintenance notices and service information with tenant organizations."
                className="min-h-101 [&_p]:max-w-86.5"
                action={
                    <Can permission="SYSTEM_CONFIGURATION.write">
                        <Button
                            variant="secondary"
                            size="sm"
                            className="gap-2 font-semibold"
                            onClick={onCompose}
                        >
                            <PlusIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                                className="size-5"
                            />
                            Compose Announcement
                        </Button>
                    </Can>
                }
            />
            <Pagination
                page={1}
                totalPages={1}
                onPageChange={() => {}}
                label="Announcements pages"
                alwaysShow
                className="pt-3"
            />
        </div>
    );
}

/** Holds the page's shape while the URL is read. */
export function AnnouncementsFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading announcements
            </span>
            <Skeleton className="h-14 w-full max-w-3xl" />
            <div className="flex flex-col gap-6">
                <Skeleton className="h-34 w-full" />
                <Skeleton className="h-119 w-full" />
            </div>
        </div>
    );
}
