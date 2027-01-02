"use client";

import { useQuery } from "@tanstack/react-query";
import { FileTextIcon, StarIcon } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { PageHeader } from "@/components/patterns/page";
import type { ReportColumn } from "@/components/patterns/report-table";
import { EmptyState } from "@/components/patterns/states";
import { ListBoundary } from "@/features/clinical/components/ClinicalList";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { Can } from "@/features/permissions/components/Can";
import { reportsQueries } from "@/features/reports/api/reportsQueries";
import {
    PAGE_SIZE,
    PagedReport,
    useReportPage,
} from "@/features/reports/components/PagedReport";
import {
    Dash,
    FigureCard,
    FigureGroup,
    FilterBar,
    PersonCell,
    SegmentedControl,
    Stars,
} from "@/features/reports/components/ReportBits";
import { ReportPart } from "@/features/reports/components/ReportPart";
import { CustomRangePicker } from "@/features/reports/components/satisfaction/CustomRangePicker";
import { LowRatedVisits } from "@/features/reports/components/satisfaction/LowRatedVisits";
import { RatingTrendChart } from "@/features/reports/components/satisfaction/RatingTrendChart";
import {
    RATING_RANGES,
    customWindow,
    isTooLong,
    windowForRange,
    type DateWindow,
    type RatingRange,
} from "@/features/reports/lib/period";
import {
    formatRating,
    ratingChange,
    ratingSeries,
} from "@/features/reports/lib/trend";
import type { CarerRating, Satisfaction } from "@/features/reports/types";
import { formatNumber } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

type RatingView = "all" | "low";

const VIEWS: { value: RatingView; label: string }[] = [
    { value: "all", label: "All ratings" },
    { value: "low", label: "Low rated" },
];

const PARAMS = {
    range: parseAsStringLiteral(RATING_RANGES.map(r => r.value)).withDefault(
        "30d",
    ),
    from: parseAsString,
    to: parseAsString,
    view: parseAsStringLiteral(VIEWS.map(v => v.value)).withDefault("all"),
};

/** "4.1" with a star, read as "4.1 out of 5 stars". */
function RatingFigure({ value }: { value: number }) {
    return (
        <>
            <span aria-hidden="true">{formatRating(value)} ★</span>
            <span className="sr-only">
                {formatRating(value)} out of 5 stars
            </span>
        </>
    );
}

/** "+0.2 vs. prior period", green up, red down. */
function ChangeLine({ change }: { change: number | null }) {
    return (
        <span className="flex items-center gap-2">
            <span
                className={cn(
                    "font-medium",
                    change !== null && change > 0 && "text-success",
                    change !== null && change < 0 && "text-danger",
                )}
            >
                {change === null ? (
                    <Dash label="No prior ratings to compare" />
                ) : change > 0 ? (
                    `+${change.toFixed(1)}`
                ) : change < 0 ? (
                    `−${Math.abs(change).toFixed(1)}`
                ) : (
                    "0.0"
                )}
            </span>
            vs. prior period
        </span>
    );
}

const columnsFor = (window: DateWindow): ReportColumn<CarerRating>[] => [
    {
        id: "carer",
        header: "Carer Name & Staff Type",
        cell: row => (
            <PersonCell
                name={row.carerName ?? "Name not recorded"}
                detail={row.staffTypeName ?? undefined}
            />
        ),
        className: "w-full min-w-56",
    },
    {
        id: "average",
        header: "Average Rating",
        cell: row =>
            row.averageRating === null ? (
                <span className="whitespace-nowrap">
                    No ratings yet (<Dash label="no rating" />)
                </span>
            ) : (
                <span className="flex items-center gap-2 whitespace-nowrap">
                    <span className="tabular-nums">
                        {formatRating(row.averageRating)}
                        <span className="sr-only"> out of 5 stars</span>
                    </span>
                    <Stars value={row.averageRating} />
                </span>
            ),
    },
    {
        id: "rated",
        header: "Rated Visits",
        cell: row => formatNumber(row.ratedVisits),
    },
    {
        id: "low",
        header: "Low Rated Visits",
        cell: row => `${formatNumber(row.lowRatedVisits)} Low rated`,
        className: "whitespace-nowrap",
    },
    {
        id: "actions",
        header: "Actions",
        cell: row =>
            row.carerId && row.lowRatedVisits > 0 ? (
                <Can permission="VISITS_OPERATIONS.read">
                    <LowRatedVisits
                        carerId={row.carerId}
                        carerName={row.carerName ?? "this carer"}
                        window={window}
                    />
                </Can>
            ) : null,
        className: "whitespace-nowrap",
    },
];

const count = (value: number | undefined) =>
    value === undefined ? <Dash /> : formatNumber(value);

/** The three figures and the daily chart, all from one answer. */
function Figures({
    report: { summary, trend },
    window,
}: {
    report: Satisfaction;
    window: DateWindow;
}) {
    const average = summary?.averageRating ?? null;
    return (
        <>
            <FigureGroup>
                <FigureCard
                    label="Organization average rating"
                    figure={
                        average === null ? (
                            <Dash label="No ratings yet" />
                        ) : (
                            <RatingFigure value={average} />
                        )
                    }
                    hint={
                        <ChangeLine
                            change={ratingChange(
                                average,
                                summary?.previousAverage ?? null,
                            )}
                        />
                    }
                />
                <FigureCard
                    label="Rated visits covered"
                    figure={count(summary?.ratedVisits)}
                    hint={
                        <>
                            {count(summary?.unratedVisits)} unrated/skipped
                            excluded from averages
                        </>
                    }
                />
                <FigureCard
                    label="Low-rated visits"
                    figure={count(summary?.lowRatedVisits)}
                    hint="Rated 1 or 2 stars"
                />
            </FigureGroup>
            <RatingTrendChart points={ratingSeries(window, trend)} />
        </>
    );
}

/**
 * Satisfaction Rating Analytics (spec 0014): post visit ratings across carers
 * for a chosen range. The range and table view live in the URL, so a
 * refresh or a shared link opens the same view.
 */
export function SatisfactionScreen() {
    return (
        <ListBoundary label="satisfaction ratings">
            <Ratings />
        </ListBoundary>
    );
}

function Ratings() {
    const [params, setParams] = useQueryStates(PARAMS);
    const span = windowForRange(
        params.range,
        customWindow(params.from, params.to),
    );
    const lowOnly = params.view === "low";
    const [page, setPage] = useReportPage(
        `${params.range}/${span.from}/${span.to}/${params.view}`,
    );

    const ratings = useQuery(reportsQueries.satisfaction(span));
    const carers = useQuery(
        reportsQueries.carerRatings({
            ...span,
            ...(lowOnly ? { lowOnly } : {}),
            page: page - 1,
            size: PAGE_SIZE,
        }),
    );
    const hasRatings = (ratings.data?.summary?.ratedVisits ?? 0) > 0;

    const chooseRange = (range: RatingRange) => {
        if (range === "custom") {
            // Start from the range on screen, so the figures do not jump.
            void setParams({ range, from: span.from, to: span.to });
        } else {
            void setParams({ range, from: null, to: null });
        }
    };

    const chooseDates = (next: DateWindow) => {
        if (isTooLong(next)) notify.error("Choose 365 days or fewer.");
        else void setParams({ from: next.from, to: next.to });
    };

    return (
        <>
            <PageHeader
                title="Satisfaction Rating Analytics"
                description="Monitor post-visit patient satisfaction across carers, patients, and time periods."
            />

            <FilterBar>
                <SegmentedControl
                    label="Date Range"
                    value={params.range}
                    options={RATING_RANGES}
                    onChange={chooseRange}
                    after={
                        params.range === "custom" && (
                            <CustomRangePicker
                                value={span}
                                onChange={chooseDates}
                            />
                        )
                    }
                />
            </FilterBar>

            <RefreshNotice queries={[ratings, carers]} />

            <ReportPart query={ratings} label="the satisfaction figures">
                {report => <Figures report={report} window={span} />}
            </ReportPart>

            <PagedReport
                title="Carer Rating Overview"
                label="the carer ratings"
                query={carers}
                page={page}
                onPageChange={setPage}
                columns={columnsFor(span)}
                toolbar={
                    <SegmentedControl
                        label="Carers shown"
                        hideLabel
                        value={params.view}
                        options={VIEWS}
                        onChange={view => void setParams({ view })}
                    />
                }
                empty={
                    lowOnly && hasRatings ? (
                        <EmptyState
                            icon={StarIcon}
                            title="No low rated visits"
                            text="No carer had a visit rated 1 or 2 stars in this period."
                            className="min-h-96"
                        />
                    ) : (
                        <EmptyState
                            icon={FileTextIcon}
                            title="No report available"
                            text="Carer satisfaction ratings will appear here once patients submit feedback on completed visits."
                            className="min-h-96"
                        />
                    )
                }
            />
        </>
    );
}
