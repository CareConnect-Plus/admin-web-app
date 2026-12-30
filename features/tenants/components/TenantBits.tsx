import * as React from "react";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { missing } from "@/features/billing/components/rateColumns";
import type { PlatformTenantStatus } from "@/features/dashboard/types";
import { TENANT_STATUS } from "@/features/tenants/tenantLabels";
import { formatDate, formatDateTime } from "@/lib/format";

export function TenantStatusBadge({
    status,
}: {
    status: PlatformTenantStatus;
}) {
    const { label, tone } = TENANT_STATUS[status];
    return (
        <Badge tone={tone} dot className="font-semibold">
            {label}
        </Badge>
    );
}

/** Someone's initials and name. The contract has no photo. */
export function PersonName({ name }: { name: string | null }) {
    if (!name) return missing;
    return (
        <span className="flex min-w-0 items-center gap-2">
            <Avatar
                name={name}
                size="xs"
                decorative
                className="text-[0.625rem]"
            />
            <span className="min-w-0 break-words">{name}</span>
        </span>
    );
}

export const dateText = (value: string | null) =>
    value && <time dateTime={value}>{formatDate(value)}</time>;

export const dateTimeText = (value: string | null) =>
    value && <time dateTime={value}>{formatDateTime(value)}</time>;

/** A label over its value, at this Figma's 14px and 16px. */
export function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <dt className="text-muted-foreground text-sm leading-4.5">
                {label}
            </dt>
            <dd className="text-foreground text-base leading-5.25 font-medium break-words has-data-[slot=badge]:flex">
                {children || missing}
            </dd>
        </div>
    );
}

/** A Figma detail card: 8px corners, no shadow, 24px padding. */
export function DetailCard({
    title,
    className = "",
    children,
}: {
    title: string;
    className?: string;
    children: React.ReactNode;
}) {
    const titleId = React.useId();
    return (
        <section
            aria-labelledby={titleId}
            className={`border-border bg-card flex min-w-0 flex-col gap-5 rounded-md border p-6 ${className}`}
        >
            <h2
                id={titleId}
                className="text-foreground text-lg leading-[normal] font-bold"
            >
                {title}
            </h2>
            {children}
        </section>
    );
}

/** The Figma's wide column beside a 390px one, stacked on narrower screens. */
export const DETAIL_GRID = "grid gap-6 xl:grid-cols-[minmax(0,1fr)_390px]";
