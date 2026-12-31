"use client";

import * as React from "react";

import { PageHeader } from "@/components/patterns/page";
import { selectPortal } from "@/features/auth/reducer/authSlice";
import { OrganizationPhotoCard } from "@/features/settings/components/organization/OrganizationPhotoCard";
import { ORGANIZATION_PROFILE_STUB } from "@/features/settings/stubs/organizationProfile";
import { ComingSoonPage } from "@/features/shell/components/ComingSoonPage";
import { OperationalMetrics } from "@/features/tenants/components/OperationalMetrics";
import {
    DETAIL_GRID,
    DetailCard,
    Field,
    TenantStatusBadge,
} from "@/features/tenants/components/TenantBits";
import { hostOf, organizationTypeLabel } from "@/features/tenants/tenantLabels";
import { useAppSelector } from "@/redux/hook";

/**
 * `/settings`: the organisation's profile on the tenant portal (spec 0032). The
 * platform has no organisation of its own, so it keeps the placeholder.
 */
export function OrganizationProfileScreen() {
    const portal = useAppSelector(selectPortal);
    if (portal !== "TENANT") {
        return (
            <ComingSoonPage href="/settings" title="Organization Settings" />
        );
    }
    return <OrganizationProfile />;
}

/** Figma node 4642:159339. */
function OrganizationProfile() {
    // STUB: becomes the organisation profile query.
    const { tenant, usage, photoUrl } = ORGANIZATION_PROFILE_STUB;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Organization Profile"
                description="View your organization's registered details, subscription limits, and compliance settings."
            />
            <div className={`${DETAIL_GRID} items-start`}>
                <div className="flex min-w-0 flex-col gap-6">
                    <DetailCard title="Organization & Details">
                        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                            <Field label="Organization name">
                                {tenant.name}
                            </Field>
                            <Field label="Organization type">
                                {organizationTypeLabel(tenant.organizationType)}
                            </Field>
                            <Field label="Subdomain">{hostOf(tenant)}</Field>
                            <Field label="Plan">{tenant.planName}</Field>
                            <Field label="Tenant ID">{tenant.reference}</Field>
                            <Field label="Provision status">
                                <TenantStatusBadge status={tenant.status} />
                            </Field>
                        </dl>
                    </DetailCard>
                    <OperationalMetrics
                        usage={usage}
                        planName={tenant.planName}
                    />
                </div>
                <div className="flex min-w-0 flex-col gap-6">
                    <OrganizationPhotoCard
                        name={tenant.name}
                        initialPhotoUrl={photoUrl}
                    />
                    <DetailCard title="Primary contact details">
                        <dl className="flex flex-col gap-5">
                            <Field label="Full name">
                                {tenant.contactName}
                            </Field>
                            <Field label="Email address">
                                {tenant.contactEmail}
                            </Field>
                            <Field label="Phone number">
                                {tenant.contactPhone}
                            </Field>
                        </dl>
                    </DetailCard>
                </div>
            </div>
        </div>
    );
}
