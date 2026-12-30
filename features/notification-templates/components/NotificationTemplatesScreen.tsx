"use client";

import * as React from "react";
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
import { EmptyState, NoResults } from "@/components/patterns/states";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TemplateCard } from "@/features/notification-templates/components/TemplateCard";
import { TemplatePreviewSheet } from "@/features/notification-templates/components/TemplatePreviewSheet";
import { BellSolidIcon } from "@/features/notification-templates/icons";
import { useTemplatesStub } from "@/features/notification-templates/stubs/notificationTemplates";
import {
    TEMPLATE_TYPE_KEYS,
    TEMPLATE_TYPES,
} from "@/features/notification-templates/templateTypes";
import type { NotificationTemplate } from "@/features/notification-templates/types";
import { Can } from "@/features/permissions/components/Can";
import { toIsoDate } from "@/lib/format";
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

/**
 * Notification Templates (spec 0026, Figma nodes 4604:122373 filled and
 * 4604:122338 empty): the wording of each automated email, by type. UI only.
 * Reads the URL, so it sits inside Suspense.
 */
export function NotificationTemplatesScreen() {
    const templates = useTemplatesStub(); // STUB: becomes the templates query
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
    }); // STUB: the endpoint filters by `type`; it has no date filter yet
    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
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
                    {templates.length === 0 ? (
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
                <TemplatePreviewSheet
                    open={previewOpen}
                    onOpenChange={setPreviewOpen}
                    email={previewed}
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
