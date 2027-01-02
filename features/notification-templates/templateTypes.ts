import type * as React from "react";

import { LockIcon, MailIcon } from "@/features/notification-templates/icons";
import type { TemplateType } from "@/features/notification-templates/types";
import { CalendarAltIcon, ChartUpIcon } from "@/features/shell/icons";

type TemplateTypeInfo = {
    label: string;
    icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
    /** The line on the template's card. */
    description: string;
    /** The line under Edit Template. */
    editText: string;
    /** Completes "Review how the ... email looks with sample tenant data." */
    emailName: string;
};

/** Every email the platform sends by itself, in the Figma's order. */
export const TEMPLATE_TYPES: Record<TemplateType, TemplateTypeInfo> = {
    INVITATION: {
        label: "Invitation",
        icon: MailIcon,
        description: "Invite a tenant or platform user to join CareConnect.",
        editText:
            "Update the invitation sent to a new tenant or platform user.",
        emailName: "invitation",
    },
    SUBSCRIPTION_EXPIRY: {
        label: "Subscription expiry",
        icon: CalendarAltIcon,
        description: "Remind tenants when their subscription is due to expire.",
        editText:
            "Update the reminder sent before a tenant’s subscription expires.",
        emailName: "subscription expiry",
    },
    SUSPENSION: {
        label: "Suspension",
        icon: LockIcon,
        description: "Notify tenants when their platform access is suspended.",
        editText: "Update the notice sent when a tenant’s access is suspended.",
        emailName: "suspension",
    },
    RATE_CHANGE: {
        label: "Rate change",
        icon: ChartUpIcon,
        description:
            "Inform tenants about changes to their subscription rates.",
        editText: "Update the notice sent when a tenant’s rates change.",
        emailName: "rate change",
    },
};

export const TEMPLATE_TYPE_KEYS = Object.keys(TEMPLATE_TYPES) as TemplateType[];

/** The type in `?type=`, or null when it is missing or unknown. */
export const toTemplateType = (value: unknown) =>
    TEMPLATE_TYPE_KEYS.find(type => type === value) ?? null;
