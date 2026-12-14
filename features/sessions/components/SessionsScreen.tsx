"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { MonitorSmartphoneIcon, SearchIcon } from "lucide-react";

import { SelectField } from "@/components/form/select-field";
import {
    DataTable,
    FiltersPopover,
    SegmentTabs,
    toTableStatus,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { sessionsQueries } from "@/features/sessions/api/sessionsQueries";
import {
    RelativeTime,
    SessionStatusBadge,
    ThisDeviceBadge,
    displayName,
    orNotRecorded,
} from "@/features/sessions/components/SessionBits";
import { SessionsSummary } from "@/features/sessions/components/SessionsSummary";
import {
    SESSION_SEARCH_MAX,
    useSessionListParams,
} from "@/features/sessions/hooks/useSessionListParams";
import { useSessionsPortal } from "@/features/sessions/hooks/useSessionsPortal";
import { ENDED_STATUS_OPTIONS, SESSION_TABS } from "@/features/sessions/status";
import type { SessionRow } from "@/features/sessions/types";
import { useDebounce } from "@/hooks/useDebounce";
import { useNow } from "@/hooks/useNow";

/** Ten rows per page (AC-7). */
export const SESSIONS_PAGE_SIZE = 10;

const SEARCH_DEBOUNCE_MS = 300;

/** One clock for the whole table, so every row's relative time agrees. */
function sessionColumns(now: number): DataTableColumn<SessionRow>[] {
    return [
        {
            id: "user",
            header: "User",
            // Your own session carries "This device" beside the name (AC-4).
            cell: s =>
                s.current ? (
                    <span className="inline-flex flex-wrap items-center gap-2">
                        {displayName(s.user)}
                        <ThisDeviceBadge />
                    </span>
                ) : (
                    displayName(s.user)
                ),
            secondary: s =>
                s.user.fullName?.trim() ? s.user.email : undefined,
            rowLink: true,
            className: "min-w-60",
        },
        { id: "role", header: "Role", cell: s => orNotRecorded(s.roleName) },
        {
            id: "device",
            header: "Device",
            cell: s => orNotRecorded(s.device),
            className: "min-w-44",
        },
        {
            id: "ipAddress",
            header: "IP Address",
            cell: s => orNotRecorded(s.ipAddress),
        },
        {
            id: "lastActivity",
            header: "Last Activity",
            cell: s => <RelativeTime value={s.lastActivityAt} now={now} />,
            className: "whitespace-nowrap",
        },
        {
            id: "status",
            header: "Status",
            cell: s => <SessionStatusBadge status={s.status} />,
        },
    ];
}

/**
 * Session Management (spec 0008 AC-1 to AC-9): stat cards, status tabs,
 * search, an "Ended status" filter and the paged session table, refreshing
 * every 30 seconds. Tab, filter, search and page live in the URL.
 */
export function SessionsScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Session Management"
                description="Monitor active user sessions across your organization and terminate sessions when necessary."
            />
            <div className="flex flex-col gap-6">
                <SessionsSummary />
                <React.Suspense fallback={<SessionListFallback />}>
                    <SessionList />
                </React.Suspense>
            </div>
        </div>
    );
}

function SessionListFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-5">
            <span className="sr-only" role="status">
                Loading sessions
            </span>
            <Skeleton className="h-9 w-56" />
            <Skeleton className="h-96 w-full rounded-xl" />
        </div>
    );
}

function SessionList() {
    const portal = useSessionsPortal();
    const params = useSessionListParams();
    const now = useNow();

    const query = useQuery(
        sessionsQueries.list(portal, {
            status: params.status,
            ...(params.searchText ? { search: params.searchText } : {}),
            page: params.page - 1,
            size: SESSIONS_PAGE_SIZE,
        }),
    );

    const totalPages = query.data?.totalPages;
    const { clampPage } = params;
    // The setter is recreated every render; an effect event keeps it out of
    // the dependency list, so the clamp runs only when the page count changes.
    const clamp = React.useEffectEvent((total: number) => clampPage(total));
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);

    // The busy bar marks a new view (page, tab, filter, search), not the
    // silent 30 second refresh.
    const status = toTableStatus({
        ...query,
        isFetching:
            query.isFetching &&
            (query.isPlaceholderData || query.data === undefined),
    });

    return (
        <SegmentTabs
            label="Session status"
            tabs={SESSION_TABS}
            value={params.tab}
            onValueChange={params.setTab}
            actions={
                <>
                    <SessionSearch
                        value={params.search}
                        onChange={params.setSearch}
                    />
                    <FiltersPopover
                        values={params.filters}
                        defaults={params.defaultFilters}
                        activeCount={params.activeFilterCount}
                        onApply={params.setFilters}
                        title="Filter sessions"
                    >
                        {formik => (
                            <SelectField
                                label="Ended status"
                                placeholder="Any ended status"
                                options={ENDED_STATUS_OPTIONS}
                                field={formik.getFieldProps("endedStatus")}
                                meta={formik.getFieldMeta("endedStatus")}
                                helpers={formik.getFieldHelpers("endedStatus")}
                            />
                        )}
                    </FiltersPopover>
                </>
            }
        >
            <DataTable
                label="Sessions"
                columns={sessionColumns(now)}
                data={query.data?.items ?? []}
                getRowId={s => s.sessionId}
                getRowHref={s =>
                    `/settings/sessions/${encodeURIComponent(s.sessionId)}`
                }
                page={params.page}
                totalPages={query.data?.totalPages ?? 0}
                onPageChange={params.setPage}
                pageSize={SESSIONS_PAGE_SIZE}
                alwaysShowPagination
                sort={null}
                onSortChange={() => {}}
                status={status}
                onRetry={() => void query.refetch()}
                empty={{
                    icon: MonitorSmartphoneIcon,
                    title: "No active sessions",
                    text: "There are currently no active user sessions in your organization. Active sessions will appear here when users sign in.",
                }}
                hasActiveFilters={params.hasActiveFilters}
                onClearFilters={() => void params.clearAll()}
                viewKey={`${params.tab}|${params.status}|${params.searchText}`}
            />
        </SegmentTabs>
    );
}

/**
 * The search box left of Filters (AC-5). Typing updates the box at once and
 * the URL 300 ms after the last key. A change from outside (Clear filters)
 * replaces what is in the box.
 */
function SessionSearch({
    value,
    onChange,
}: {
    value: string;
    onChange: (text: string) => void;
}) {
    const [draft, setDraft] = React.useState(value);
    const [seen, setSeen] = React.useState(value);
    if (value !== seen) {
        setSeen(value);
        setDraft(value);
    }

    const settled = useDebounce(draft, SEARCH_DEBOUNCE_MS);
    React.useEffect(() => {
        // Only a value the user has stopped typing, never a stale one. Compare
        // trimmed text: the URL drops `q` when it is blank, so a whitespace-only
        // box would otherwise never settle and would rewrite the URL each render.
        if (settled !== draft) return;
        if (settled.trim() === value.trim()) return;
        onChange(settled);
    }, [settled, draft, value, onChange]);

    return (
        <div className="relative w-full sm:w-80">
            <SearchIcon
                aria-hidden="true"
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <Input
                type="search"
                aria-label="Search sessions"
                placeholder="Search by email, session ID, IP or device"
                autoComplete="off"
                maxLength={SESSION_SEARCH_MAX}
                value={draft}
                onChange={event => setDraft(event.target.value)}
                className="h-9 pl-9"
            />
        </div>
    );
}
