"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";

import {
    Pagination,
    SegmentTabs,
    useTableParams,
} from "@/components/patterns/data-table";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import {
    MetricCard,
    MetricGroup,
    PageHeader,
} from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserGroupSolidIcon } from "@/features/dashboard/icons";
import { Can } from "@/features/permissions/components/Can";
import { PlanCard, planTitle } from "@/features/plans/components/PlanCard";
import { PlanSheet } from "@/features/plans/components/PlanSheet";
import { MONTHLY_REVENUE_STUB, PLANS_STUB } from "@/features/plans/stubs/plans";
import type { Plan, PlanInput } from "@/features/plans/types";
import { formatNumber } from "@/lib/format";
import { notify } from "@/lib/notify";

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

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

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

type PlansScreenProps = {
    initialPlans?: readonly Plan[];
    monthlyRevenue?: number | null;
};

/**
 * Subscription Plans (spec 0022, Figma nodes 4604:117517 filled and
 * 4604:117707 empty): the figures, the plan cards by status, and creating,
 * editing, archiving and restoring a plan. UI only: changes stay on this page
 * until the endpoints can be used. Reads the URL, so it sits inside Suspense.
 */
export function PlansScreen({
    initialPlans = PLANS_STUB, // STUB: becomes the plans query
    monthlyRevenue = MONTHLY_REVENUE_STUB, // STUB: becomes the plan summary query
}: PlansScreenProps) {
    const [plans, setPlans] = React.useState<readonly Plan[]>(initialPlans); // STUB: changes are kept locally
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

    const activeCount = plans.filter(p => p.status === "ACTIVE").length;
    const visible = plans.filter(
        plan =>
            params.tab === "all" ||
            plan.status === (params.tab === "active" ? "ACTIVE" : "ARCHIVED"),
    );
    const totalPages = Math.ceil(visible.length / PAGE_SIZE);
    const clamp = React.useEffectEvent((total: number) =>
        params.clampPage(total),
    );
    React.useEffect(() => clamp(totalPages), [totalPages]);
    const start = (params.page - 1) * PAGE_SIZE;

    const openCreate = () => setSheet({ open: true, plan: null });

    const savePlan = async (input: PlanInput) => {
        await wait(600); // STUB: becomes the create or edit plan mutation
        const now = new Date().toISOString(); // STUB:
        const editing = sheet.plan;
        if (editing) {
            // prettier-ignore
            setPlans(current => current.map(p => p.id === editing.id ? { ...p, ...input, updatedAt: now } : p)); // STUB:
            notify.success(
                "Plan updated",
                `${planTitle(input.name)} is up to date.`,
            );
            return;
        }
        // prettier-ignore
        const created: Plan = { visitHoursCap: null, maxCarers: null, maxPatients: null, ...input, id: `stub-plan-${now}`, code: null, status: "ACTIVE", monthlyFee: null, annualFee: null, assignedTenants: 0, createdAt: now, updatedAt: null }; // STUB:
        setPlans(current => [created, ...current]); // STUB:
        // The new plan is first under All, whatever tab was open.
        params.setTab("all");
        notify.success(
            "Plan created",
            `${planTitle(input.name)} can now be assigned to organisations.`,
        );
    };

    const toggleStatus = async () => {
        const plan = status.plan;
        if (!plan) return;
        const archiving = plan.status === "ACTIVE";
        await wait(600); // STUB: becomes the archive or restore plan mutation
        // prettier-ignore
        setPlans(current => current.map(p => p.id === plan.id ? { ...p, status: archiving ? "ARCHIVED" : "ACTIVE" } : p)); // STUB:
        notify.success(
            archiving ? "Plan archived" : "Plan restored",
            `${planTitle(plan.name)} is now ${archiving ? "archived" : "active"}.`,
        );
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
                <MetricGroup className="lg:grid-cols-2 xl:grid-cols-3">
                    <MetricCard
                        label="Total plans"
                        value={plans.length}
                        hint="All created plans"
                        {...CARD}
                    />
                    <MetricCard
                        label="Active plans"
                        value={activeCount}
                        hint="Available for tenant assignment"
                        {...CARD}
                    />
                    <MetricCard
                        label="Monthly recurring revenue"
                        value={monthlyRevenue}
                        format="price"
                        hint="Computed from assigned plans"
                        {...CARD}
                    />
                </MetricGroup>
                <section
                    aria-label="Subscription plans"
                    className="border-border bg-card @container rounded-xl border p-5.75 pb-3.75"
                >
                    <SegmentTabs
                        label="Plan status"
                        tabs={TABS}
                        value={params.tab}
                        onValueChange={params.setTab}
                        className={FIGMA_TABS}
                    >
                        {visible.length > 0 ? (
                            <ul className="grid gap-6 @4xl:grid-cols-2">
                                {visible
                                    .slice(start, start + PAGE_SIZE)
                                    .map(plan => (
                                        <li key={plan.id}>
                                            <PlanCard
                                                plan={plan}
                                                lastActive={
                                                    plan.status === "ACTIVE" &&
                                                    activeCount === 1
                                                }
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
                                tab={plans.length === 0 ? "all" : params.tab}
                                onCreate={openCreate}
                            />
                        )}
                        <Pagination
                            page={params.page}
                            totalPages={totalPages}
                            onPageChange={params.setPage}
                            label="Subscription plans pages"
                            alwaysShow
                            className={visible.length > 0 ? "pt-9" : "pt-3"}
                        />
                    </SegmentTabs>
                </section>
            </div>

            <PlanSheet
                open={sheet.open}
                onOpenChange={open => setSheet(s => ({ ...s, open }))}
                plan={sheet.plan}
                onSave={savePlan}
            />
            {status.plan && (
                <ConfirmDialog
                    open={status.open}
                    onOpenChange={open => setStatus(s => ({ ...s, open }))}
                    tone={status.plan.status === "ACTIVE" ? "warning" : "info"}
                    {...statusCopy(status.plan)}
                    onConfirm={toggleStatus}
                    returnFocusTo={titleRef}
                />
            )}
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
