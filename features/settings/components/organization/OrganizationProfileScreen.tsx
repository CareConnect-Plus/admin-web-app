"use client";

import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/patterns/page";
import { AccessDeniedState, Loaded } from "@/components/patterns/states";
import { Alert } from "@/components/ui/alert";
import { selectPortal } from "@/features/auth/reducer/authSlice";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { organizationQueries } from "@/features/settings/api/organizationQueries";
import { OrganizationPhotoCard } from "@/features/settings/components/organization/OrganizationPhotoCard";
import type { Organization } from "@/features/settings/types";
import { ComingSoonPage } from "@/features/shell/components/ComingSoonPage";
import { OperationalMetrics } from "@/features/tenants/components/OperationalMetrics";
import {
    DETAIL_GRID,
    DetailCard,
    Field,
    TenantStatusBadge,
} from "@/features/tenants/components/TenantBits";
import { hostOf, organizationTypeLabel } from "@/features/tenants/tenantLabels";
import { isAccessDenied } from "@/lib/api/errors";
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

/**
 * Figma node 4642:159339. The API does not send everything the Figma draws yet.
 * What is missing shows a dash, and a notice says why (spec 0032).
 */
function OrganizationProfile() {
    const query = useQuery(organizationQueries.mine());

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Organization Profile"
                description="View your organization's registered details, subscription limits, and compliance settings."
            />
            {/* Access can be removed while the page is open, so a refusal hides
                the details already shown. */}
            {isAccessDenied(query.error) ? (
                <div className="border-border bg-card rounded-xl border">
                    <AccessDeniedState />
                </div>
            ) : (
                <>
                    <RefreshNotice queries={[query]} retryLabel="Retry" />
                    <Loaded query={query} label="your organization">
                        {organization => (
                            <>
                                {isIncomplete(organization) && (
                                    <Alert
                                        tone="info"
                                        title="Some details are not available here yet"
                                    >
                                        A dash marks each one. They will show
                                        here once they are ready.
                                    </Alert>
                                )}
                                <OrganizationCards
                                    organization={organization}
                                />
                            </>
                        )}
                    </Loaded>
                </>
            )}
        </div>
    );
}

/**
 * Whether the API still leaves out details it will always send later. It reads
 * only those that are never null once they exist, so an organisation with no
 * phone number, type or subdomain does not count.
 */
const isIncomplete = ({
    reference,
    status,
    activePatients,
    activeCarers,
    visitsToday,
    visitsYesterday,
}: Organization) =>
    [
        reference,
        status,
        activePatients,
        activeCarers,
        visitsToday,
        visitsYesterday,
    ].some(value => value == null);

function OrganizationCards({ organization }: { organization: Organization }) {
    const { name, planName, status } = organization;
    return (
        <div className={`${DETAIL_GRID} items-start`}>
            <div className="flex min-w-0 flex-col gap-6">
                <DetailCard title="Organization & Details">
                    <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                        <Field label="Organization name">{name}</Field>
                        <Field label="Organization type">
                            {organizationTypeLabel(
                                organization.organizationType ?? null,
                            )}
                        </Field>
                        <Field label="Subdomain">
                            {hostOf({
                                subdomain: organization.subdomain ?? null,
                            })}
                        </Field>
                        <Field label="Plan">{planName}</Field>
                        <Field label="Tenant ID">
                            {organization.reference}
                        </Field>
                        <Field label="Provision status">
                            {status && <TenantStatusBadge status={status} />}
                        </Field>
                    </dl>
                    <p className="text-muted-foreground text-sm">
                        To change these details or the primary contact, contact
                        CareConnect support.
                    </p>
                </DetailCard>
                <OperationalMetrics usage={organization} planName={planName} />
            </div>
            <div className="flex min-w-0 flex-col gap-6">
                <OrganizationPhotoCard name={name} />
                <DetailCard title="Primary contact details">
                    <dl className="flex flex-col gap-5">
                        <Field label="Full name">
                            {organization.contactName}
                        </Field>
                        <Field label="Email address">
                            {organization.contactEmail}
                        </Field>
                        <Field label="Phone number">
                            {organization.contactPhone}
                        </Field>
                    </dl>
                </DetailCard>
            </div>
        </div>
    );
}
