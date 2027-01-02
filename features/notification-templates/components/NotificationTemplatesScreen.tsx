"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PlusIcon } from "lucide-react";

import { DateRangeField } from "@/components/form/date-range-field";
import {
    FiltersPopover,
    Pagination,
    SegmentTabs,
    tableFilter,
    useTableParams,
} from "@/components/patterns/data-table";
import { PageHeader } from "@/components/patterns/page";
import {
    EmptyState,
    NoResults,
    QueryErrorState,
} from "@/components/patterns/states";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { templatesQueries } from "@/features/notification-templates/api/templatesQueries";
import { TemplateCard } from "@/features/notification-templates/components/TemplateCard";
import { SavedTemplatePreviewSheet } from "@/features/notification-templates/components/TemplatePreviewSheet";
import { BellSolidIcon } from "@/features/notification-templates/icons";
import { isInUse, missingTypes } from "@/features/notification-templates/inUse";
import {
    TEMPLATE_TYPE_KEYS,
    TEMPLATE_TYPES,
} from "@/features/notification-templates/templateTypes";
import type {
    NotificationTemplate,
    TemplateType,
} from "@/features/notification-templates/types";
import { Can } from "@/features/permissions/components/Can";
import { isAccessDenied } from "@/lib/api/errors";
import { LOCALE, toIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 10;

const TABS = [
    { value: "ALL" as const, label: "All" },
    ...TEMPLATE_TYPE_KEYS.map(value => ({
        value,
        label: TEMPLATE_TYPES[value].label,
    })),
];

const FILTERS = { updated: tableFilter.isoDateRange() };

function CreateTemplateLink({ variant }: { variant: "header" | "empty" }) {
    const header = variant === "header";
    return (
        <Can permission="SYSTEM_CONFIGURATION.write">
            <Link
                href="/notification-templates/new"
                className={cn(
                    buttonVariants({
                        variant: header ? "primary" : "secondary",
                        size: header ? "lg" : "sm",
                    }),
                    "gap-2 font-semibold",
                    header && "text-base",
                )}
            >
                <PlusIcon
                    data-icon="inline-start"
                    aria-hidden="true"
                    className={header ? "size-6" : "size-5"}
                />
                Create a Template
            </Link>
        </Can>
    );
}

/** Names the emails nobody receives, and lets a writer fix each one. */
function MissingTypesNotice({ types }: { types: TemplateType[] }) {
    const labels = types.map(type => TEMPLATE_TYPES[type].label);
    return (
        <Alert tone="warning">
            {`No email is sent for ${new Intl.ListFormat(LOCALE).format(labels)}, because there is no template.`}
            <Can permission="SYSTEM_CONFIGURATION.write">
                <span className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5">
                    {types.map(type => (
                        <Link
                            key={type}
                            href={`/notification-templates/new?type=${type}`}
                            className={buttonVariants({
                                variant: "link",
                            })}
                        >
                            {`Create ${TEMPLATE_TYPES[type].label} template`}
                        </Link>
                    ))}
                </span>
            </Can>
        </Alert>
    );
}

/**
 * Notification Templates (spec 0026, Figma nodes 4604:122373 filled and
 * 4604:122338 empty): the wording of each automated email, by type. Reads the
 * URL, so it sits inside Suspense.
 */
export function NotificationTemplatesScreen() {
    const query = useQuery(templatesQueries.list());
    const templates = query.data ?? [];
    // The last template stays in place while the sheet slides out.
    const [previewed, setPreviewed] =
        React.useState<NotificationTemplate | null>(null);
    const [previewOpen, setPreviewOpen] = React.useState(false);

    const params = useTableParams({
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
        filters: FILTERS,
    });
    const { updated } = params.filters;
    const visible = templates.filter(({ type, updatedAt }) => {
        const day = updatedAt && toIsoDate(updatedAt);
        return (
            (params.tab === "ALL" || type === params.tab) &&
            (!updated || (day && day >= updated.from && day <= updated.to))
        );
    });
    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    const loaded = query.data !== undefined;
    React.useEffect(() => {
        if (loaded) clamp(totalPages);
    }, [loaded, totalPages]);
    const denied = query.isError && isAccessDenied(query.error);
    const missing = loaded && !denied ? missingTypes(templates) : [];
    const start = (params.page - 1) * PAGE_SIZE;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className="[&_h1]:font-bold [&>div]:items-center"
                title="Notification Templates"
                description={
                    <span className="block text-base leading-[normal]">
                        Select a ready-to-use system template to edit, or create
                        one from scratch.
                    </span>
                }
                actions={<CreateTemplateLink variant="header" />}
            />
            {missing.length > 0 && <MissingTypesNotice types={missing} />}
            {/* 23px and 15px, because the Figma's padding includes the border. */}
            <section
                aria-label="Notification templates"
                className="border-border bg-card rounded-xl border p-5.75 pb-3.75"
            >
                <SegmentTabs
                    label="Notification type"
                    // Five tabs are wider than a phone, so they scroll there.
                    className="max-md:**:[[role=tab]]:flex-none max-md:**:[[role=tablist]]:max-w-full max-md:**:[[role=tablist]]:justify-start max-md:**:[[role=tablist]]:overflow-x-auto"
                    tabs={TABS}
                    value={params.tab}
                    onValueChange={params.setTab}
                    actions={
                        <FiltersPopover
                            values={params.filters}
                            defaults={params.defaultFilters}
                            activeCount={params.activeFilterCount}
                            onApply={params.setFilters}
                            title="Filter templates"
                        >
                            {formik => (
                                <DateRangeField
                                    label="Date updated"
                                    field={formik.getFieldProps("updated")}
                                    meta={formik.getFieldMeta("updated")}
                                    helpers={formik.getFieldHelpers("updated")}
                                />
                            )}
                        </FiltersPopover>
                    }
                >
                    {query.isError && (!loaded || denied) ? (
                        <QueryErrorState
                            error={query.error}
                            onRetry={() => void query.refetch()}
                            title="Could not load the templates"
                            className="min-h-101"
                        />
                    ) : !loaded ? (
                        <div aria-busy="true">
                            <span role="status" className="sr-only">
                                Loading notification templates
                            </span>
                            <Skeleton className="h-101 w-full" />
                        </div>
                    ) : templates.length === 0 ? (
                        <EmptyState
                            size="panel"
                            icon={BellSolidIcon}
                            title="No notification templates yet"
                            text="Create your first notification template to standardise automated emails sent to tenants and platform users."
                            className="min-h-137.75 [&_p]:max-w-86.5"
                            action={<CreateTemplateLink variant="empty" />}
                        />
                    ) : visible.length === 0 ? (
                        <NoResults
                            className="min-h-101"
                            onClearFilters={params.clearAll}
                        />
                    ) : (
                        <div className="grid gap-6 xl:grid-cols-2">
                            {visible
                                .slice(start, start + PAGE_SIZE)
                                .map(template => (
                                    <TemplateCard
                                        key={template.id}
                                        template={template}
                                        inUse={isInUse(templates, template)}
                                        onPreview={() => {
                                            setPreviewed(template);
                                            setPreviewOpen(true);
                                        }}
                                    />
                                ))}
                        </div>
                    )}
                    <Pagination
                        page={params.page}
                        totalPages={totalPages}
                        onPageChange={params.setPage}
                        label="Notification templates pages"
                        alwaysShow
                        className="pt-3"
                    />
                </SegmentTabs>
            </section>

            {previewed && (
                <SavedTemplatePreviewSheet
                    open={previewOpen}
                    onOpenChange={setPreviewOpen}
                    template={previewed}
                />
            )}
        </div>
    );
}

/** Holds the page's shape while the URL is read. */
export function NotificationTemplatesFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading notification templates
            </span>
            <Skeleton className="h-14 w-full max-w-3xl" />
            <Skeleton className="h-158 w-full" />
        </div>
    );
}
