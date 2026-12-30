"use client";

import * as React from "react";
import type { FormikProps } from "formik";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { Can } from "@/features/permissions/components/Can";
import { useDiscardGuard } from "@/features/roles/hooks/useDiscardGuard";
import {
    useSystemParametersController,
    type SystemParameterName,
    type SystemParametersValues,
} from "@/features/settings/hooks/useSystemParametersController";
import { LinkIcon, UserGroupSolidIcon } from "@/features/settings/icons";
import {
    ACTIVE_ADMIN_SESSIONS_STUB,
    SYSTEM_PARAMETERS_STUB,
    type SystemParameters,
} from "@/features/settings/stubs/systemParameters";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

type ParameterField = {
    name: SystemParameterName;
    label: string;
    unit: "minute" | "hour" | "day";
};

type ParameterSection = {
    title: string;
    description: string;
    fields: readonly ParameterField[];
    note?: React.ReactNode;
    /** Spans both columns of cards. */
    wide?: boolean;
};

const { superAdmin, tenantAdmin } = ACTIVE_ADMIN_SESSIONS_STUB; // STUB: becomes the session counts query

const SECTIONS: readonly ParameterSection[] = [
    {
        title: "Security & Session Governance",
        description: "Idle timeout windows before forced re-authentication",
        fields: [
            {
                name: "superAdminSessionTimeout",
                label: "Super Admin Session Timeout",
                unit: "minute",
            },
            {
                name: "tenantAdminSessionTimeout",
                label: "Tenant Admin Session Timeout",
                unit: "minute",
            },
        ],
        note: (
            <Note icon={<UserGroupSolidIcon />}>
                <strong className="font-bold">
                    {superAdmin + tenantAdmin} active admin sessions
                </strong>{" "}
                currently connected ({superAdmin} Super Admin, {tenantAdmin}{" "}
                Tenant Admin).
            </Note>
        ),
    },
    {
        title: "Onboarding & Invitation Expiry",
        description: "Lifespan of single-use account activation links",
        fields: [
            {
                name: "superAdminInviteExpiry",
                label: "Super Admin Invite Expiry",
                unit: "hour",
            },
            {
                name: "tenantInviteExpiry",
                label: "Tenant Invite Expiry",
                unit: "day",
            },
        ],
        // The policy the platform ships with, not the values being edited.
        note: (
            <Note icon={<LinkIcon />}>
                Default policy: Super Admin links expire after 24 hours; Tenant
                Admin links expire after 14 days.
            </Note>
        ),
    },
    {
        title: "Subscriptions & Billing",
        description: "Post-expiry grace window before workspace suspension",
        fields: [
            {
                name: "subscriptionGracePeriod",
                label: "Subscription Expiry Grace Period",
                unit: "day",
            },
        ],
    },
    {
        title: "Hardware & Telemetry",
        description: "IoT device monitoring and live dashboard polling rates",
        fields: [
            {
                name: "bleInactivityThreshold",
                label: "BLE Inactivity Alert Threshold",
                unit: "hour",
            },
            {
                name: "dashboardRefreshInterval",
                label: "Dashboard Refresh Interval",
                unit: "minute",
            },
        ],
    },
    {
        title: "Support Ticket Escalation SLAs",
        description:
            "Automated escalation timers across L1, L2, and L3 support tiers (must satisfy L1 < L2 < L3)",
        fields: [
            {
                name: "l1EscalationThreshold",
                label: "L1 Escalation Threshold",
                unit: "hour",
            },
            {
                name: "l2EscalationThreshold",
                label: "L2 Escalation Threshold",
                unit: "hour",
            },
            {
                name: "l3EscalationThreshold",
                label: "L3 Escalation Threshold",
                unit: "hour",
            },
        ],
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

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * System Parameter Configuration (spec 0019): the platform's timeouts, link
 * lifespans, grace period, polling rates and escalation timers. Admins who
 * may not change them see the values alone. UI only: saving resolves locally.
 */
export function SystemParametersScreen() {
    const parameters = SYSTEM_PARAMETERS_STUB; // STUB: becomes the system parameters query

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="System Parameter Configuration"
                description="Adjust global platform security, billing grace windows, SLA thresholds, and monitoring intervals without code deployments."
            />
            <Can
                permission="SYSTEM_CONFIGURATION.write"
                fallback={<ParametersReadOnly parameters={parameters} />}
            >
                <ParametersForm parameters={parameters} />
            </Can>
        </div>
    );
}

function ParametersForm({ parameters }: { parameters: SystemParameters }) {
    const { formik, dirty, isLoading } = useSystemParametersController({
        parameters,
        onSave: async () => {
            await wait(600); // STUB: becomes the update system parameters mutation
            notify.success(
                "System parameters updated",
                "The new values are saved.",
            );
        },
    });
    const guard = useDiscardGuard(dirty);

    const save = (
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
                <SectionGrid>
                    {section => (
                        <SectionFields section={section} formik={formik} />
                    )}
                </SectionGrid>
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
                        save
                    ) : (
                        <DisabledReason reason="No changes yet">
                            {save}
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
                {section.fields.map(({ name, label, unit }) => (
                    <TextField
                        key={name}
                        label={label}
                        className={FIELD_CLASS}
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={5}
                        suffix={`${unit}s`}
                        field={formik.getFieldProps(name)}
                        meta={formik.getFieldMeta(name)}
                    />
                ))}
            </div>
        </div>
    );
}

/** What an admin without write access sees: the values, no controls. */
function ParametersReadOnly({ parameters }: { parameters: SystemParameters }) {
    return (
        <SectionGrid>
            {section => (
                <DetailGrid
                    columns={section.wide ? 3 : 2}
                    items={section.fields.map(({ name, label, unit }) => ({
                        label,
                        value: `${parameters[name]} ${unit}${parameters[name] === 1 ? "" : "s"}`,
                    }))}
                />
            )}
        </SectionGrid>
    );
}

/** The cards, two to a row, each holding what `children` renders for it. */
function SectionGrid({
    children,
}: {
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
                    {section.note}
                </SectionCard>
            ))}
        </div>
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
