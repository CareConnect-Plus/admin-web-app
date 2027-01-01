"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { RefreshCwIcon } from "lucide-react";

import { tableFilter, useTableParams } from "@/components/patterns/data-table";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { QueryErrorState } from "@/components/patterns/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { plural } from "@/features/clinical/components/ClinicalBits";
import { LIVE_REFRESH_SECONDS } from "@/features/visits/api/visitsQueries";
import { LivenessNotices } from "@/features/visits/components/map/LivenessNotices";
import {
    VISIT_DETAILS_TITLE_ID,
    VisitDetailsPanel,
} from "@/features/visits/components/map/VisitDetailsPanel";
import {
    VisitLabel,
    visitPinId,
} from "@/features/visits/components/map/VisitPin";
import { useLiveMap } from "@/features/visits/hooks/useLiveMap";
import type { LocatedPin, MapPin } from "@/features/visits/types";
import { countVisits, isLocated } from "@/features/visits/visitLabels";
import { formatClock, formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

// MapLibre needs the browser, and its code loads only on this page.
const VisitMap = dynamic(
    () => import("@/features/visits/components/map/VisitMap"),
    { ssr: false, loading: () => <Skeleton className="size-full" /> },
);

/** Neighbourhoods, from the API. No personal data, so the URL may hold one. */
const FILTERS = { area: tableFilter.text() };
const ALL_AREAS = "__all";

/** Live Visit Map (spec 0017): on site now or checked out today, on a map. */
export function LiveVisitMapScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Live Visit Map"
                description="See every visit on site or checked out today, and where the carer checked in or out."
            />
            <React.Suspense fallback={<MapFallback />}>
                <LiveVisitMapContent />
            </React.Suspense>
        </div>
    );
}

const CARDS: {
    key: keyof ReturnType<typeof countVisits>;
    label: string;
    hint: string;
}[] = [
    {
        key: "active",
        label: "Active visits",
        hint: "Visits currently in progress",
    },
    {
        key: "checkedIn",
        label: "Checked in",
        hint: "Carers checked in successfully",
    },
    {
        key: "checkedOut",
        label: "Checked out",
        hint: "Carers checked out successfully",
    },
    {
        key: "livenessConcerns",
        label: "Liveness concern",
        hint: "Visits flagged for liveness review",
    },
];

function LiveVisitMapContent() {
    const params = useTableParams({
        prefix: "map",
        sortableFields: [],
        filters: FILTERS,
    });
    const area = params.filters.area || null;
    const { query, isDenied, notices, closeNotice, staleMinutes } =
        useLiveMap();
    const [selectedId, setSelectedId] = React.useState<string | null>(null);
    const [isRefreshing, setIsRefreshing] = React.useState(false);

    const { data, error } = query;

    // A visit that leaves the map, or that a new area hides, loses its
    // selection for good: it must not open again by itself.
    const [lastArea, setLastArea] = React.useState(area);
    const chosen = data?.visits.find(visit => visit.visitId === selectedId);
    const isHiddenByArea =
        area !== lastArea && area !== null && chosen?.area !== area;
    if (area !== lastArea) setLastArea(area);
    if (selectedId && data && (!chosen || isHiddenByArea)) setSelectedId(null);

    // Access can be taken away while the page is open, so a refusal also
    // replaces what is already on screen.
    if (error && (!data || isDenied))
        return (
            <div className="border-border bg-card rounded-xl border">
                <QueryErrorState
                    error={error}
                    onRetry={() => void query.refetch()}
                    title="We could not load the live visit map"
                />
            </div>
        );
    if (!data) return <MapFallback />;

    const visits = area
        ? data.visits.filter(visit => visit.area === area)
        : data.visits;
    const figures = countVisits(visits);
    const located = visits.filter(isLocated);
    const unlocated = visits.filter(visit => !isLocated(visit));
    const selected = visits.find(v => v.visitId === selectedId) ?? null;
    const updated = formatClock(data.updatedAt ?? query.dataUpdatedAt);

    const chooseArea = (next: string) => params.setFilters({ area: next });
    const openNotice = (visit: MapPin) => {
        if (area && visit.area !== area) void chooseArea("");
        setSelectedId(visit.visitId);
        closeNotice(visit.visitId);
        document.getElementById(VISIT_DETAILS_TITLE_ID)?.focus();
    };
    const closeDetails = () => {
        if (selectedId)
            document.getElementById(visitPinId(selectedId))?.focus();
        setSelectedId(null);
    };
    // The button spins for its own press, not for the silent refreshes.
    const refresh = async () => {
        setIsRefreshing(true);
        await query.refetch();
        setIsRefreshing(false);
    };
    const choice = {
        selectedId: selected?.visitId ?? null,
        onSelect: setSelectedId,
    };

    return (
        <div className="flex flex-col gap-6">
            <MetricGroup className="lg:grid-cols-4">
                {CARDS.map(({ key, label, hint }) => (
                    <MetricCard
                        key={key}
                        label={label}
                        hint={hint}
                        value={figures[key]}
                    />
                ))}
            </MetricGroup>

            <div className="flex flex-wrap items-end justify-between gap-4">
                <AreaSelect
                    areas={data.areas}
                    value={area ?? ""}
                    onChange={chooseArea}
                />
                <div className="flex items-center gap-4">
                    <span className="bg-card text-subtle-foreground flex h-9 items-center rounded-sm px-2.5 text-xs font-medium">
                        {`Live · ${data.refreshSeconds || LIVE_REFRESH_SECONDS}s refresh`}
                    </span>
                    <Button
                        variant="secondary"
                        size="sm"
                        loading={isRefreshing}
                        onClick={() => void refresh()}
                    >
                        <RefreshCwIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                        />
                        Refresh
                    </Button>
                </div>
            </div>

            {staleMinutes !== null && (
                <Alert
                    title="The map is out of date"
                    action={
                        <Button
                            variant="secondary"
                            size="sm"
                            loading={isRefreshing}
                            onClick={() => void refresh()}
                        >
                            Try again
                        </Button>
                    }
                >
                    These visits are {/* Not read out again each minute. */}
                    <span aria-live="off">{ageOf(staleMinutes)}</span> old.
                    Refreshing is not working, so things may have changed.
                </Alert>
            )}
            {error && staleMinutes === null && (
                <p role="alert" className="text-warning text-sm font-medium">
                    {`The map could not refresh, so it still shows ${updated}. It keeps trying.`}
                </p>
            )}

            <LivenessNotices
                notices={notices}
                onOpen={openNotice}
                onDismiss={closeNotice}
            />

            <div className="flex flex-col gap-4 xl:flex-row">
                <div className="flex min-w-0 flex-col gap-4 xl:flex-1">
                    <section
                        aria-label="Visit map"
                        className="border-border bg-card relative h-[512px] overflow-hidden rounded-md border"
                    >
                        <MapOrList visits={located} {...choice} />
                        <div className="border-border bg-card absolute top-3.5 left-3.5 z-10 flex items-center gap-2.5 rounded-sm border p-2.5">
                            <span className="text-foreground text-sm font-medium">
                                {area ?? "All areas"}
                            </span>
                            <span className="text-muted-foreground text-xs">
                                {plural(visits.length, "visit", "visits")}
                                {` · Updated ${updated}`}
                            </span>
                        </div>
                    </section>
                    {unlocated.length > 0 && (
                        <section
                            aria-labelledby="unlocated-title"
                            className="border-border bg-card flex flex-col gap-3 rounded-md border p-5"
                        >
                            <h2
                                id="unlocated-title"
                                className="text-foreground text-sm font-semibold"
                            >
                                Not on the map
                            </h2>
                            <VisitButtons
                                label="Visits with no location"
                                visits={unlocated}
                                {...choice}
                            />
                        </section>
                    )}
                </div>
                <VisitDetailsPanel
                    visit={selected}
                    visitCount={visits.length}
                    onClose={closeDetails}
                />
            </div>
        </div>
    );
}

/** "3 minutes", or "1h 05m" once that reads better. */
const ageOf = (minutes: number) =>
    minutes < 60
        ? plural(minutes, "minute", "minutes")
        : formatDuration(minutes);

function AreaSelect({
    areas,
    value,
    onChange,
}: {
    areas: readonly string[];
    /** Empty for every area. */
    value: string;
    onChange: (area: string) => void;
}) {
    // An area in the URL stays listed when its last visit has ended.
    const options = value && !areas.includes(value) ? [value, ...areas] : areas;
    return (
        <Select
            value={value || ALL_AREAS}
            onValueChange={next =>
                onChange(!next || next === ALL_AREAS ? "" : next)
            }
        >
            <SelectTrigger aria-label="Area" className="h-11 w-full sm:w-68">
                <SelectValue>{() => value || "All areas"}</SelectValue>
            </SelectTrigger>
            <SelectContent>
                <SelectItem value={ALL_AREAS}>All areas</SelectItem>
                {options.map(area => (
                    <SelectItem key={area} value={area}>
                        {area}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

type Choice = {
    selectedId: string | null;
    onSelect: (visitId: string) => void;
};
type MapProps = Choice & { visits: readonly LocatedPin[] };

let webglSupport: boolean | undefined;
function supportsWebgl() {
    webglSupport ??= Boolean(
        document.createElement("canvas").getContext("webgl2"),
    );
    return webglSupport;
}
const subscribeNever = () => () => {};

/** The map, or a plain list of the same visits when the browser has no WebGL. */
function MapOrList(props: MapProps) {
    const canDraw = React.useSyncExternalStore(
        subscribeNever,
        supportsWebgl,
        () => true,
    );
    return canDraw ? <VisitMap {...props} /> : <VisitList {...props} />;
}

function VisitList(props: MapProps) {
    return (
        <div className="flex h-full flex-col gap-4 overflow-y-auto p-5 pt-20">
            <p className="text-muted-foreground text-sm">
                This browser cannot draw the map, so the visits are listed here.
            </p>
            <VisitButtons label="Visits" {...props} />
        </div>
    );
}

/** Visits as plain buttons, for the ones with no pin to press. */
function VisitButtons({
    label,
    visits,
    selectedId,
    onSelect,
}: Choice & { label: string; visits: readonly MapPin[] }) {
    return (
        <ul aria-label={label} className="grid gap-3 sm:grid-cols-2">
            {visits.map(visit => (
                <li key={visit.visitId}>
                    <button
                        type="button"
                        id={visitPinId(visit.visitId)}
                        aria-pressed={visit.visitId === selectedId}
                        onClick={() => onSelect(visit.visitId)}
                        className={cn(
                            "border-border hover:border-input-hover focus-ring flex w-full cursor-pointer flex-col items-start gap-px rounded-sm border p-3 text-left transition-colors",
                            visit.visitId === selectedId &&
                                "border-primary bg-brand-tint",
                        )}
                    >
                        <VisitLabel visit={visit} />
                    </button>
                </li>
            ))}
        </ul>
    );
}

function MapFallback() {
    return (
        <div aria-busy="true">
            <span role="status" className="sr-only">
                Loading the live visit map
            </span>
            <Skeleton className="h-[720px] w-full" />
        </div>
    );
}
