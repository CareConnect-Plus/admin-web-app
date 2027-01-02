"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";

import {
    Pagination,
    SegmentTabs,
    useTableParams,
} from "@/components/patterns/data-table";
import { ClashDialog, ConfirmDialog } from "@/components/patterns/dialogs";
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
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserGroupSolidIcon } from "@/features/dashboard/icons";
import { Can } from "@/features/permissions/components/Can";
import { plansQueries } from "@/features/plans/api/plansQueries";
import { PlanCard } from "@/features/plans/components/PlanCard";
import { PlanLossDialog } from "@/features/plans/components/PlanLossDialog";
import { PlanSheet } from "@/features/plans/components/PlanSheet";
import { usePlanActions } from "@/features/plans/hooks/usePlanActions";
import { planTitle } from "@/features/plans/planTitle";
import { isLastActive } from "@/features/plans/safety";
import type { Plan, PlanInput } from "@/features/plans/types";
import { isAccessDenied } from "@/lib/api/errors";
import { formatNumber } from "@/lib/format";

/** Two rows of two, as in the Figma. */
const PAGE_SIZE = 4;

const TABS = [
    { value: "all", label: "All" },
    { value: "active", label: "Active" },
    { value: "archived", label: "Archived" },
] as const;

type PlanTab = (typeof TABS)[number]["value"];

/** The Figma card: 20px padding with its border, a 16px label, natural line heights. */
const CARD = {
    className: "p-4.75 shadow-xs",
    labelClassName: "text-base leading-[normal]",
    valueClassName: "leading-[normal] normal-nums",
    hintClassName: "leading-[normal]",
};

/** The Figma's tabs fill their 36px track, with 12px sides and semibold text. */
const FIGMA_TABS =
    "[&_[data-slot=tabs-list]]:h-9! [&_[data-slot=tabs-list]]:p-0 [&_[data-slot=tabs-trigger]]:-my-px [&_[data-slot=tabs-trigger]]:h-9 [&_[data-slot=tabs-trigger]]:px-2.75 [&_[data-slot=tabs-trigger]]:font-semibold";

/** The dialog's words before archiving or restoring a plan. */
function statusCopy(plan: Plan) {
    const title = planTitle(plan.name);
    if (plan.status === "ARCHIVED") {
        return {
            title: "Restore plan?",
            description: `${title} can be assigned to organisations again.`,
            confirmLabel: "Restore plan",
        };
    }
    const count = plan.assignedTenants;
    const stay =
        count === 0
            ? "No organisation is on it."
            : `The ${count === 1 ? "organisation" : `${formatNumber(count)} organisations`} on it ${count === 1 ? "stays" : "stay"} on it.`;
    return {
        title: "Archive plan?",
        description: `${title} can no longer be assigned to organisations. ${stay}`,
        confirmLabel: "Archive plan",
    };
}

/** A failed refresh keeps the figures already shown, unless access was taken away. */
function PlanFigures() {
    const query = useQuery(plansQueries.summary());
    if (query.isError && (!query.data || isAccessDenied(query.error)))
        return (
            <section
                aria-label="Plan figures"
                className="border-border bg-card rounded-xl border"
            >
                <QueryErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                    title="Could not load the plan figures"
                    className="py-8"
                />
            </section>
        );
    return (
        <MetricGroup className="lg:grid-cols-2 xl:grid-cols-3">
            <MetricCard
                label="Total plans"
                value={query.data?.total ?? null}
                loading={query.isPending}
                hint="All created plans"
                {...CARD}
            />
            <MetricCard
                label="Active plans"
                value={query.data?.active ?? null}
                loading={query.isPending}
                hint="Available for tenant assignment"
                {...CARD}
            />
            <MetricCard
                label="Monthly recurring revenue"
                value={query.data?.monthlyRecurringRevenue ?? null}
                loading={query.isPending}
                format="price"
                hint="Computed from assigned plans"
                {...CARD}
            />
        </MetricGroup>
    );
}

/** The contract gives no order, so the newest plan is put first here. */
const newestFirst = (plans: readonly Plan[]) =>
    plans.toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

/**
 * Subscription Plans (spec 0022, Figma nodes 4604:117517 filled and
 * 4604:117707 empty): the figures, the plan cards by status, and creating,
 * editing, archiving and restoring a plan. The API sends every plan at once, so
 * the tabs and pages are made here. Reads the URL, so it sits inside Suspense.
 */
export function PlansScreen() {
    // Tenants are assigned elsewhere, so each visit counts them again.
    const query = useQuery({
        ...plansQueries.list(),
        refetchOnMount: "always",
    });
    const actions = usePlanActions();
    // Each keeps its plan while it closes, so the text does not change on the way out.
    const [sheet, setSheet] = React.useState<{
        open: boolean;
        plan: Plan | null;
    }>({ open: false, plan: null });
    const [status, setStatus] = React.useState<{
        open: boolean;
        plan: Plan | null;
    }>({ open: false, plan: null });
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    const params = useTableParams<Record<never, never>, PlanTab>({
        tabs: TABS.map(tab => tab.value),
        sortableFields: [],
    });

    const denied = query.isError && isAccessDenied(query.error);
    const plans = query.data && newestFirst(query.data);
    const visible = plans?.filter(
        plan =>
            params.tab === "all" ||
            plan.status === (params.tab === "active" ? "ACTIVE" : "ARCHIVED"),
    );
    const totalPages = visible && Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => {
        if (totalPages !== undefined) clamp(totalPages);
    }, [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    const openCreate = () => setSheet({ open: true, plan: null });

    const savePlan = async (input: PlanInput) => {
        if (sheet.plan)
            return actions.update(sheet.plan, input, plan =>
                setSheet(s => ({ ...s, plan })),
            );
        const result = await actions.create(input);
        // The new plan is first under All, whatever tab was open.
        if (result === "saved") void params.setTab("all");
        return result;
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                titleRef={titleRef}
                className="[&>div]:items-center"
                title="Subscription Plans Management"
                description={
                    <span className="block text-base leading-[normal]">
                        Manage subscription plans by defining usage limits and
                        the features available to tenant organizations.
                    </span>
                }
                actions={
                    <Can permission="SUBSCRIPTION_BILLING.write">
                        <Button
                            size="lg"
                            className="gap-2 text-base font-semibold"
                            onClick={openCreate}
                        >
                            <PlusIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                                className="size-6"
                            />
                            Create Plan
                        </Button>
                    </Can>
                }
            />
            <div className="flex flex-col gap-6">
                <PlanFigures />
                <section
                    aria-label="Subscription plans"
                    className="border-border bg-card @container rounded-xl border p-5.75 pb-3.75"
                >
                    {denied ? (
                        <AccessDeniedState />
                    ) : (
                        <SegmentTabs
                            label="Plan status"
                            tabs={TABS}
                            value={params.tab}
                            onValueChange={params.setTab}
                            className={FIGMA_TABS}
                        >
                            {plans && visible ? (
                                <>
                                    {visible.length > 0 ? (
                                        <ul className="grid gap-6 @4xl:grid-cols-2">
                                            {visible
                                                .slice(start, start + PAGE_SIZE)
                                                .map(plan => (
                                                    <li key={plan.id}>
                                                        <PlanCard
                                                            plan={plan}
                                                            lastActive={isLastActive(
                                                                plan,
                                                                plans,
                                                            )}
                                                            onEdit={() =>
                                                                setSheet({
                                                                    open: true,
                                                                    plan,
                                                                })
                                                            }
                                                            onToggleStatus={() =>
                                                                setStatus({
                                                                    open: true,
                                                                    plan,
                                                                })
                                                            }
                                                        />
                                                    </li>
                                                ))}
                                        </ul>
                                    ) : (
                                        <NoPlans
                                            tab={
                                                plans.length === 0
                                                    ? "all"
                                                    : params.tab
                                            }
                                            onCreate={openCreate}
                                        />
                                    )}
                                    <Pagination
                                        page={params.page}
                                        totalPages={totalPages ?? 0}
                                        onPageChange={params.setPage}
                                        label="Subscription plans pages"
                                        alwaysShow
                                        className={
                                            visible.length > 0 ? "pt-9" : "pt-3"
                                        }
                                    />
                                </>
                            ) : query.isError ? (
                                <QueryErrorState
                                    error={query.error}
                                    onRetry={() => void query.refetch()}
                                    title="Could not load the subscription plans"
                                    className="min-h-101"
                                />
                            ) : (
                                <CardsLoading />
                            )}
                        </SegmentTabs>
                    )}
                </section>
            </div>

            <PlanSheet
                open={sheet.open}
                onOpenChange={open => setSheet(s => ({ ...s, open }))}
                plan={sheet.plan}
                onSave={savePlan}
            >
                <ClashDialog {...actions.clashDialog} />
                <PlanLossDialog {...actions.lossDialog} />
            </PlanSheet>
            {status.plan && (
                <ConfirmDialog
                    open={status.open}
                    onOpenChange={open => setStatus(s => ({ ...s, open }))}
                    tone={status.plan.status === "ACTIVE" ? "warning" : "info"}
                    {...statusCopy(status.plan)}
                    onConfirm={async () => {
                        if (status.plan)
                            await actions.toggleStatus(status.plan);
                    }}
                    returnFocusTo={titleRef}
                />
            )}
        </div>
    );
}

function CardsLoading() {
    return (
        <div aria-busy="true" className="grid gap-6 pb-2 @4xl:grid-cols-2">
            <span role="status" className="sr-only">
                Loading subscription plans
            </span>
            <Skeleton className="h-125 w-full rounded-2xl" />
            <Skeleton className="h-125 w-full rounded-2xl" />
        </div>
    );
}

/** No plan at all is the Figma's empty state; an empty tab has its own words. */
function NoPlans({ tab, onCreate }: { tab: PlanTab; onCreate: () => void }) {
    if (tab !== "all") {
        return (
            <EmptyState
                size="panel"
                icon={UserGroupSolidIcon}
                title={`No ${tab} plans`}
                text={
                    tab === "active"
                        ? "Restore an archived plan, or create one, to assign it to organisations."
                        : "Plans you archive will appear here."
                }
                className="min-h-101"
            />
        );
    }
    return (
        <EmptyState
            size="panel"
            icon={UserGroupSolidIcon}
            title="No subscription plans yet"
            text="Create your first subscription plan to define the usage limits and features available to tenant organisations."
            className="min-h-101 gap-6"
            action={
                <Can permission="SUBSCRIPTION_BILLING.write">
                    <Button
                        variant="secondary"
                        size="sm"
                        className="gap-2 font-semibold"
                        onClick={onCreate}
                    >
                        <PlusIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                            className="size-5"
                        />
                        Create Plan
                    </Button>
                </Can>
            }
        />
    );
}

/** Holds the page's shape while the URL is read. */
export function PlansScreenFallback() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span role="status" className="sr-only">
                Loading subscription plans
            </span>
            <Skeleton className="h-14 w-full max-w-3xl" />
            <div className="flex flex-col gap-6">
                <Skeleton className="h-34 w-full" />
                <Skeleton className="h-125 w-full" />
            </div>
        </div>
    );
}
