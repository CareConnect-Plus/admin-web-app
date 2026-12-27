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
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { VisitDetailsPanel } from "@/features/visits/components/map/VisitDetailsPanel";
import {
    VisitLabel,
    visitPinId,
} from "@/features/visits/components/map/VisitPin";
import {
    LIVE_REFRESH_SECONDS,
    useLiveVisits,
} from "@/features/visits/hooks/useLiveVisits";
import {
    VISIT_AREA_KEYS,
    VISIT_AREAS,
    livePhase,
    type LivePhase,
    type LiveVisit,
    type VisitArea,
} from "@/features/visits/stubs/visits";
import { formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";

// MapLibre needs the browser, and its code loads only on this page.
const VisitMap = dynamic(
    () => import("@/features/visits/components/map/VisitMap"),
    { ssr: false, loading: () => <Skeleton className="size-full" /> },
);

const FILTERS = { area: tableFilter.oneOf(VISIT_AREA_KEYS) };

const ALL_AREAS = "all";
const AREA_OPTIONS = [
    { value: ALL_AREAS, label: "All areas" },
    ...VISIT_AREA_KEYS.map(area => ({ value: area, label: VISIT_AREAS[area] })),
];

/** Live Visit Map (spec 0017): the visits in progress, on a map. UI only. */
export function LiveVisitMapScreen({
    visits,
}: {
    /** Defaults to the stub visits. */
    visits?: readonly LiveVisit[];
}) {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Live Visit Map"
                description="Monitor active visits and carer deployment in real time."
            />
            <React.Suspense
                fallback={
                    <div aria-busy="true">
                        <span role="status" className="sr-only">
                            Loading the live visit map
                        </span>
                        <Skeleton className="h-[720px] w-full" />
                    </div>
                }
            >
                <LiveVisitMapContent source={visits} />
            </React.Suspense>
        </div>
    );
}

function LiveVisitMapContent({ source }: { source?: readonly LiveVisit[] }) {
    const { visits, updatedAt, isRefreshing, refresh } = useLiveVisits(source);
    const params = useTableParams({
        prefix: "map",
        sortableFields: [],
        filters: FILTERS,
    });
    const [selectedRef, setSelectedRef] = React.useState<string | null>(null);

    const { area } = params.filters;
    const shown = area ? visits.filter(v => v.live.area === area) : visits;
    const selected = shown.find(v => v.ref === selectedRef) ?? null;
    const count = (phase: LivePhase) =>
        visits.filter(v => livePhase(v) === phase).length;

    const chooseArea = (next: VisitArea | null) => {
        params.setFilters({ area: next });
        setSelectedRef(null);
    };
    const closeDetails = () => {
        if (selectedRef) {
            document.getElementById(visitPinId(selectedRef))?.focus();
        }
        setSelectedRef(null);
    };

    return (
        <div className="flex flex-col gap-6">
            <MetricGroup className="lg:grid-cols-4">
                <MetricCard
                    label="Active visits"
                    value={visits.length}
                    hint="Visits currently in progress"
                />
                <MetricCard
                    label="Checked in"
                    value={count("CHECKED_IN")}
                    hint="Carers checked in successfully"
                />
                <MetricCard
                    label="Checked out"
                    value={count("CHECKED_OUT")}
                    hint="Carers checked out successfully"
                />
                <MetricCard
                    label="Liveness concern"
                    value={count("CONCERN")}
                    hint="Visits flagged for liveness review"
                />
            </MetricGroup>

            <div className="flex flex-wrap items-end justify-between gap-4">
                <AreaSelect value={area} onChange={chooseArea} />
                <div className="flex items-center gap-4">
                    <span className="bg-card text-subtle-foreground flex h-9 items-center rounded-sm px-2.5 text-xs font-medium">
                        {`Live · ${LIVE_REFRESH_SECONDS}s refresh`}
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

            <div className="flex flex-col gap-4 xl:flex-row">
                <section
                    aria-label="Active visit map"
                    className="border-border bg-card relative h-[512px] min-w-0 overflow-hidden rounded-md border xl:flex-1"
                >
                    <MapOrList
                        visits={shown}
                        selectedRef={selected?.ref ?? null}
                        onSelect={setSelectedRef}
                    />
                    <div className="border-border bg-card absolute top-3.5 left-3.5 z-10 flex items-center gap-2.5 rounded-sm border p-2.5">
                        <span className="text-foreground text-sm font-medium">
                            {area
                                ? `${VISIT_AREAS[area]}, Ikeja`
                                : "Ikeja, Lagos"}
                        </span>
                        <span className="text-muted-foreground text-xs">
                            {shown.length === 0
                                ? "0 active visits"
                                : `${shown.length} of ${visits.length} visits`}
                            {` · Updated ${formatClock(updatedAt)}`}
                        </span>
                    </div>
                </section>
                <VisitDetailsPanel
                    visit={selected}
                    visitCount={shown.length}
                    updatedAt={updatedAt}
                    onClose={closeDetails}
                />
            </div>
        </div>
    );
}

function AreaSelect({
    value,
    onChange,
}: {
    value: VisitArea | null;
    onChange: (area: VisitArea | null) => void;
}) {
    const labelOf = (v: unknown) =>
        AREA_OPTIONS.find(option => option.value === v)?.label ?? "";

    return (
        <Select
            value={value ?? ALL_AREAS}
            onValueChange={next =>
                onChange(VISIT_AREA_KEYS.find(key => key === next) ?? null)
            }
        >
            <SelectTrigger aria-label="Area" className="h-11 w-full sm:w-68">
                <SelectValue>{labelOf}</SelectValue>
            </SelectTrigger>
            <SelectContent>
                {AREA_OPTIONS.map(option => (
                    <SelectItem key={option.value} value={option.value}>
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

type MapProps = {
    visits: readonly LiveVisit[];
    selectedRef: string | null;
    onSelect: (ref: string) => void;
};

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

function VisitList({ visits, selectedRef, onSelect }: MapProps) {
    return (
        <div className="flex h-full flex-col gap-4 overflow-y-auto p-5 pt-20">
            <p className="text-muted-foreground text-sm">
                This browser cannot draw the map, so the visits are listed here.
            </p>
            <ul
                aria-label="Active visits"
                className="grid gap-3 sm:grid-cols-2"
            >
                {visits.map(visit => (
                    <li key={visit.ref}>
                        <button
                            type="button"
                            id={visitPinId(visit.ref)}
                            aria-pressed={visit.ref === selectedRef}
                            onClick={() => onSelect(visit.ref)}
                            className={cn(
                                "border-border hover:border-input-hover focus-ring flex w-full cursor-pointer flex-col items-start gap-px rounded-sm border p-3 text-left transition-colors",
                                visit.ref === selectedRef &&
                                    "border-primary bg-brand-tint",
                            )}
                        >
                            <VisitLabel visit={visit} />
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}
