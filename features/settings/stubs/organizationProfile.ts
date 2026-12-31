import type { Tenant, TenantUsage } from "@/features/tenants/types";

/** The signed in admin's own organisation (spec 0032). */
export type OrganizationProfile = {
    tenant: Pick<
        Tenant,
        | "name"
        | "reference"
        | "organizationType"
        | "subdomain"
        | "planName"
        | "status"
        | "contactName"
        | "contactEmail"
        | "contactPhone"
    >;
    usage: TenantUsage;
    /** ASSUMED: the contract has no photo yet. */
    photoUrl: string | null;
};

/*
 * STUB: the Figma's organisation (node 4642:159339). `GET /tenant/organization`
 * returns only the name, plan and limits, so it cannot fill this page yet.
 */
export const ORGANIZATION_PROFILE_STUB: OrganizationProfile = {
    tenant: {
        name: "Lagos HomeCare Specialists",
        reference: "Tenant-0004",
        organizationType: "DOMICILIARY_CARE",
        subdomain: "lagos-homecare",
        planName: "Enterprise",
        status: "ACTIVE",
        contactName: "Amina Okafor",
        contactEmail: "amina@lagoshomecare.ng",
        contactPhone: "+2348012345678",
    },
    usage: {
        activePatients: 1240,
        maxPatients: 1500,
        activeCarers: 480,
        maxCarers: 600,
        visitsToday: 1120,
        visitsYesterday: 1075,
    },
    photoUrl: "/stub/organizations/lagos-homecare.jpg",
};
