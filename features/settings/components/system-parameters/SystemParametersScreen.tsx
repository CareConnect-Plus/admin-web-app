"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import type { FormikProps } from "formik";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import {
    ClashDialog,
    ConfirmDialog,
    QuestionDialog,
} from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { AccessDeniedState, Loaded } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { Can } from "@/features/permissions/components/Can";
import { useDiscardGuard } from "@/features/roles/hooks/useDiscardGuard";
import { systemParametersQueries } from "@/features/settings/api/systemParametersQueries";
import { useSaveSystemParameters } from "@/features/settings/hooks/useSaveSystemParameters";
import {
    useSystemParametersController,
    type SystemParametersValues,
} from "@/features/settings/hooks/useSystemParametersController";
import { LinkIcon, UserGroupSolidIcon } from "@/features/settings/icons";
import {
    PARAMETER_DETAILS,
    sameParameters,
    withUnit,
} from "@/features/settings/lib/systemParameters";
import type {
    SystemParameterName,
    SystemParametersView,
} from "@/features/settings/types";
import { isAccessDenied } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

type ParameterSection = {
    title: string;
    description: string;
    fields: readonly SystemParameterName[];
    note?: (view: SystemParametersView) => React.ReactNode;
    /** Spans both columns of cards. */
    wide?: boolean;
};

const SECTIONS: readonly ParameterSection[] = [
    {
        title: "Security & Session Governance",
        description: "Idle timeout windows before forced re-authentication",
        fields: ["superAdminTimeoutMinutes", "tenantAdminTimeoutMinutes"],
        note: view => <ActiveSessions view={view} />,
    },
    {
        title: "Onboarding & Invitation Expiry",
        description: "Lifespan of single-use account activation links",
        fields: ["superAdminInviteHours", "tenantInviteDays"],
        // The policy the platform ships with, not the values being edited.
        note: () => (
            <Note icon={<LinkIcon />}>
                Default policy: Super Admin links expire after 24 hours; Tenant
                Admin links expire after 14 days.
            </Note>
        ),
    },
    {
        title: "Subscriptions & Billing",
        description: "Post-expiry grace window before workspace suspension",
        fields: ["gracePeriodDays"],
    },
    {
        title: "Hardware & Telemetry",
        description: "IoT device monitoring and live dashboard polling rates",
        fields: ["bleInactivityHours", "dashboardRefreshMinutes"],
    },
    {
        title: "Support Ticket Escalation SLAs",
        description:
            "Automated escalation timers across L1, L2, and L3 support tiers (must satisfy L1 < L2 < L3)",
        fields: ["l1EscalationHours", "l2EscalationHours", "l3EscalationHours"],
        wide: true,
    },
];

/** Side by side only when the card is wide enough for one line labels. */
const COLUMN_CLASS: Record<number, string | undefined> = {
    2: "@md:grid-cols-2",
    3: "@xl:grid-cols-3",
};

/** This Figma frame draws 48px inputs, taller than the kit's 40px. */
const FIELD_CLASS =
    "gap-1 **:data-[slot=input-group]:h-12 **:data-[slot=input-group]:rounded-sm **:data-[slot=input-group]:px-3";

/**
 * Pressing a button would blur the field, whose error then pushes the button
 * away before the click lands. So the field keeps focus while the mouse is down.
 */
const keepFieldFocus = (event: React.MouseEvent) => event.preventDefault();

/**
 * System Parameter Configuration (spec 0019): the platform's timeouts, link
 * lifespans, grace period, polling rates and escalation timers. Admins who
 * may not change them see the values alone.
 */
export function SystemParametersScreen() {
    const query = useQuery(systemParametersQueries.view());

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="System Parameter Configuration"
                description="Adjust global platform security, billing grace windows, SLA thresholds, and monitoring intervals without code deployments."
            />
            {/* Access can be removed while the page is open, so a refusal hides
                the values already shown. */}
            {isAccessDenied(query.error) ? (
                <div className="border-border bg-card rounded-xl border">
                    <AccessDeniedState />
                </div>
            ) : (
                <>
                    <RefreshNotice queries={[query]} retryLabel="Retry" />
                    <Loaded query={query} label="the system parameters">
                        {view => (
                            <Can
                                permission="SYSTEM_CONFIGURATION.write"
                                fallback={<ParametersReadOnly view={view} />}
                            >
                                <ParametersForm view={view} />
                            </Can>
                        )}
                    </Loaded>
                </>
            )}
        </div>
    );
}

function ParametersForm({ view }: { view: SystemParametersView }) {
    const { opened, setOpened, save, clashDialog, questionDialog } =
        useSaveSystemParameters(view.values);
    const { formik, dirty, isLoading, refused } = useSystemParametersController(
        { opened, onSave: save },
    );
    // A refresh shows at once, unless it would replace what is being typed.
    if (!dirty && !isLoading && !sameParameters(opened, view.values))
        setOpened(view.values);
    const guard = useDiscardGuard(dirty);

    const saveButton = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            className="h-12 px-4 font-semibold"
            onMouseDown={keepFieldFocus}
        >
            Save Changes
        </SubmitButton>
    );

    return (
        <>
            <Form
                formik={formik}
                aria-label="System parameters"
                className="gap-8"
            >
                <SectionGrid view={view}>
                    {section => (
                        <SectionFields section={section} formik={formik} />
                    )}
                </SectionGrid>
                {refused && (
                    <p role="alert" className="text-danger text-right text-sm">
                        {refused}
                    </p>
                )}
                <div className="flex justify-end gap-4">
                    <Button
                        variant="secondary"
                        className="h-12 min-w-28 px-4 font-semibold"
                        disabled={isLoading}
                        onMouseDown={keepFieldFocus}
                        onClick={() => formik.resetForm()}
                    >
                        Cancel
                    </Button>
                    {dirty ? (
                        saveButton
                    ) : (
                        <DisabledReason reason="No changes yet">
                            {saveButton}
                        </DisabledReason>
                    )}
                </div>
            </Form>
            <ConfirmDialog
                {...guard.dialog}
                tone="warning"
                title="Discard changes?"
                description="Your changes to the system parameters will be lost."
                confirmLabel="Discard"
            />
            <ClashDialog {...clashDialog} />
            <QuestionDialog {...questionDialog} />
        </>
    );
}

function SectionFields({
    section,
    formik,
}: {
    section: ParameterSection;
    formik: FormikProps<SystemParametersValues>;
}) {
    return (
        <div className="@container">
            <div
                className={cn(
                    "grid items-start gap-5",
                    COLUMN_CLASS[section.fields.length],
                )}
            >
                {section.fields.map(name => (
                    <TextField
                        key={name}
                        label={PARAMETER_DETAILS[name].label}
                        className={FIELD_CLASS}
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={5}
                        suffix={`${PARAMETER_DETAILS[name].unit}s`}
                        field={formik.getFieldProps(name)}
                        meta={formik.getFieldMeta(name)}
                    />
                ))}
            </div>
        </div>
    );
}

/** What an admin without write access sees: the values, no controls. */
function ParametersReadOnly({ view }: { view: SystemParametersView }) {
    return (
        <SectionGrid view={view}>
            {section => (
                <DetailGrid
                    columns={section.wide ? 3 : 2}
                    items={section.fields.map(name => ({
                        label: PARAMETER_DETAILS[name].label,
                        value: withUnit(name, view.values[name]),
                    }))}
                />
            )}
        </SectionGrid>
    );
}

/** The cards, two to a row, each holding what `children` renders for it. */
function SectionGrid({
    view,
    children,
}: {
    view: SystemParametersView;
    children: (section: ParameterSection) => React.ReactNode;
}) {
    return (
        <div className="grid gap-6 xl:grid-cols-2">
            {SECTIONS.map(section => (
                <SectionCard
                    key={section.title}
                    title={section.title}
                    description={section.description}
                    className={cn(section.wide && "xl:col-span-2")}
                >
                    {children(section)}
                    {section.note?.(view)}
                </SectionCard>
            ))}
        </div>
    );
}

function ActiveSessions({
    view: { activeSuperAdminSessions, activeTenantAdminSessions },
}: {
    view: SystemParametersView;
}) {
    const total = activeSuperAdminSessions + activeTenantAdminSessions;
    return (
        <Note icon={<UserGroupSolidIcon />}>
            <strong className="font-bold">
                {total} active admin {total === 1 ? "session" : "sessions"}
            </strong>{" "}
            currently connected ({activeSuperAdminSessions} Super Admin,{" "}
            {activeTenantAdminSessions} Tenant Admin).
        </Note>
    );
}

/** The grey line with an icon under a card's fields. */
function Note({
    icon,
    children,
}: {
    icon: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <div className="bg-muted flex items-start gap-4 rounded-md p-3">
            <span className="text-subtle-foreground shrink-0">{icon}</span>
            <p className="text-foreground min-w-0 flex-1 text-sm">{children}</p>
        </div>
    );
}
