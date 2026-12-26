"use client";

import * as React from "react";
import Link from "next/link";
import { FileTextIcon, StarIcon } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import { PageHeader } from "@/components/patterns/page";
import {
    ReportTable,
    type ReportColumn,
} from "@/components/patterns/report-table";
import { EmptyState } from "@/components/patterns/states";
import { Can } from "@/features/permissions/components/Can";
import {
    Dash,
    FigureCard,
    FigureGroup,
    FilterBar,
    FilterSelect,
    PersonCell,
    SegmentedControl,
    Stars,
} from "@/features/reports/components/ReportBits";
import { CustomRangePicker } from "@/features/reports/components/satisfaction/CustomRangePicker";
import { RatingTrendChart } from "@/features/reports/components/satisfaction/RatingTrendChart";
import {
    RATING_RANGES,
    today,
    windowForRange,
    type DateWindow,
    type RatingRange,
} from "@/features/reports/lib/period";
import {
    LOW_RATING_BELOW,
    RATING_FILTERS,
    satisfactionReport,
    type CarerRatingRow,
    type RatingFilter,
} from "@/features/reports/stubs/satisfaction";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type RatingView = "all" | "low";

const VIEWS: { value: RatingView; label: string }[] = [
    { value: "all", label: "All ratings" },
    { value: "low", label: "Low rated" },
];

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const PARAMS = {
    range: parseAsStringLiteral(RATING_RANGES.map(r => r.value)).withDefault(
        "30d",
    ),
    from: parseAsString,
    to: parseAsString,
    filter: parseAsStringLiteral(RATING_FILTERS.map(f => f.value)).withDefault(
        "carer",
    ),
    view: parseAsStringLiteral(VIEWS.map(v => v.value)).withDefault("all"),
};

/** A custom range from the URL, or null when it is missing or malformed. */
function customFrom(from: string | null, to: string | null): DateWindow | null {
    if (!from || !to || !ISO_DAY.test(from) || !ISO_DAY.test(to)) return null;
    if (from > to || to > today()) return null;
    return { from, to };
}

/** "4.1" with a star, read as "4.1 out of 5 stars". */
function RatingFigure({ value }: { value: number }) {
    return (
        <>
            <span aria-hidden="true">{value.toFixed(1)} ★</span>
            <span className="sr-only">{value.toFixed(1)} out of 5 stars</span>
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

const COLUMNS: ReportColumn<CarerRatingRow>[] = [
    {
        id: "carer",
        header: "Carer Name & Staff Type",
        cell: row => (
            <PersonCell
                name={row.carer.name}
                detail={row.carer.staffType}
                avatarUrl={row.carer.avatarUrl}
            />
        ),
        className: "w-full min-w-56",
    },
    {
        id: "average",
        header: "Average Rating",
        cell: row =>
            row.average === null ? (
                <span className="whitespace-nowrap">
                    No ratings yet (<Dash label="no rating" />)
                </span>
            ) : (
                <span className="flex items-center gap-2 whitespace-nowrap">
                    <span className="tabular-nums">
                        {row.average.toFixed(1)}
                        <span className="sr-only"> out of 5 stars</span>
                    </span>
                    <Stars value={row.average} />
                </span>
            ),
    },
    {
        id: "rated",
        header: "Rated Visits",
        cell: row => formatNumber(row.rated),
    },
    {
        id: "low",
        header: "Low Rated Visits",
        cell: row => `${formatNumber(row.lowRated)} Low rated`,
        className: "whitespace-nowrap",
    },
    {
        id: "actions",
        header: "Actions",
        cell: row =>
            row.latestLowVisitId ? (
                <Can permission="VISITS_OPERATIONS.read">
                    <Link
                        // STUB: becomes the visit detail page once Visits is built.
                        href={`/visits?visit=${encodeURIComponent(row.latestLowVisitId)}`}
                        className="text-primary focus-ring rounded-sm font-semibold whitespace-nowrap hover:underline"
                    >
                        View visit
                        <span className="sr-only">
                            {" "}
                            rated low for {row.carer.name}
                        </span>
                    </Link>
                </Can>
            ) : null,
        className: "whitespace-nowrap",
    },
];

/**
 * Satisfaction Rating Analytics (spec 0014): post visit ratings across carers
 * for a chosen range. The range, filter and table view live in the URL, so a
 * refresh or a shared link opens the same view. UI only.
 */
export function SatisfactionScreen() {
    const [params, setParams] = useQueryStates(PARAMS);

    const custom = customFrom(params.from, params.to);
    const span = windowForRange(params.range, custom);
    const report = satisfactionReport(span); // STUB: becomes the ratings query

    const hasRatings = report.rated > 0;
    const rows =
        params.view === "low"
            ? report.carers.filter(row => row.lowRated > 0)
            : report.carers;

    const chooseRange = (range: RatingRange) => {
        if (range === "custom") {
            // Start from the range on screen, so the figures do not jump.
            void setParams({ range, from: span.from, to: span.to });
        } else {
            void setParams({ range, from: null, to: null });
        }
    };

    return (
        <div className="flex flex-col gap-8">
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
                                onChange={next =>
                                    void setParams({
                                        from: next.from,
                                        to: next.to,
                                    })
                                }
                            />
                        )
                    }
                />
                <FilterSelect<RatingFilter>
                    label="Filter by"
                    value={params.filter}
                    options={RATING_FILTERS}
                    onChange={filter => void setParams({ filter })}
                />
            </FilterBar>

            <FigureGroup>
                <FigureCard
                    label="Organization average rating"
                    figure={
                        report.average === null ? (
                            <Dash label="No ratings yet" />
                        ) : (
                            <RatingFigure value={report.average} />
                        )
                    }
                    hint={<ChangeLine change={report.change} />}
                />
                <FigureCard
                    label="Rated visits covered"
                    figure={formatNumber(report.rated)}
                    hint={`${formatNumber(report.unrated)} unrated/skipped excluded from averages`}
                />
                <FigureCard
                    label="Low-rated visits"
                    figure={formatNumber(report.lowRated)}
                    hint={`Rated below ${LOW_RATING_BELOW} stars`}
                />
            </FigureGroup>

            <RatingTrendChart points={report.series} />

            <ReportTable
                title="Carer Rating Overview"
                columns={COLUMNS}
                rows={rows}
                getRowId={row => row.carer.id}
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
                    hasRatings ? (
                        <EmptyState
                            icon={StarIcon}
                            title="No low rated visits"
                            text={`No carer had a visit rated below ${LOW_RATING_BELOW} stars in this period.`}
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
        </div>
    );
}
