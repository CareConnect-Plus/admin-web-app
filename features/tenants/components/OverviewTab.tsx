import { OperationalMetrics } from "@/features/tenants/components/OperationalMetrics";
import {
    dateTimeText,
    DETAIL_GRID,
    DetailCard,
    Field,
    PersonName,
    TenantStatusBadge,
} from "@/features/tenants/components/TenantBits";
import {
    hostOf,
    organizationTypeLabel,
    TENANT_STATUS,
} from "@/features/tenants/tenantLabels";
import type { TenantRecord } from "@/features/tenants/types";

/** Overview (Figma nodes 4604:118085 filled and 4604:118447 with no activity). */
export function OverviewTab({ record }: { record: TenantRecord }) {
    const { tenant, usage } = record;
    return (
        <div className={`${DETAIL_GRID} items-start`}>
            <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-6">
                <DetailCard title="Tenant information">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                        <Field label="Organization name">{tenant.name}</Field>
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
                <OperationalMetrics usage={usage} planName={tenant.planName} />
            </div>
            <div className="flex min-w-0 flex-col gap-6">
                {record.statusReason && <StatusChange record={record} />}
                <DetailCard title="Primary contact details">
                    <dl className="flex flex-col gap-5">
                        <Field label="Full name">{tenant.contactName}</Field>
                        <Field label="Email address">
                            {tenant.contactEmail}
                        </Field>
                        <Field label="Phone number">
                            {tenant.contactPhone}
                        </Field>
                    </dl>
                </DetailCard>
                <DetailCard title="Provisioning details">
                    <dl className="flex flex-col gap-5">
                        <Field label="Provisioned by">
                            <PersonName name={record.provisionedByName} />
                        </Field>
                        <Field label="Provisioned date">
                            {dateTimeText(tenant.createdAt)}
                        </Field>
                    </dl>
                </DetailCard>
            </div>
        </div>
    );
}

/** Not drawn in the Figma: why a tenant was suspended or deactivated. */
function StatusChange({ record }: { record: TenantRecord }) {
    const { label } = TENANT_STATUS[record.tenant.status];
    return (
        <DetailCard title={`${label} access`}>
            <dl className="flex flex-col gap-5">
                <Field label="Reason">{record.statusReason}</Field>
                {record.statusDetails && (
                    <Field label="Additional details">
                        <span className="whitespace-pre-line">
                            {record.statusDetails}
                        </span>
                    </Field>
                )}
                <Field label={`${label} on`}>
                    {dateTimeText(record.statusChangedAt)}
                </Field>
            </dl>
        </DetailCard>
    );
}
