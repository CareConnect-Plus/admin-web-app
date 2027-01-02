import type { PlatformAdminDetail } from "@/features/admins/types";
import type { Announcement } from "@/features/announcements/types";
import type { PlanRate } from "@/features/billing/types";
import type { HealthReport } from "@/features/monitoring/types";
import type { NotificationTemplate } from "@/features/notification-templates/types";
import { PLANS_STUB } from "@/features/plans/stubs/plans";
import type { Plan } from "@/features/plans/types";
import type { AssignedUser, RoleDetail } from "@/features/roles/types";
import type { SessionDetail } from "@/features/sessions/types";
import type { SystemParametersView } from "@/features/settings/types";
import type { Portal } from "@/lib/api/types";
import { seedAdmins } from "@/mocks/fixtures/admins";
import {
    seedAnnouncements,
    seedTemplates,
} from "@/mocks/fixtures/announcements";
import { seedBillingRates } from "@/mocks/fixtures/billingRates";
import { seedClinical, type MockClinical } from "@/mocks/fixtures/clinical";
import {
    seedCompliance,
    type MockCompliance,
} from "@/mocks/fixtures/compliance";
import { seedFinance, type MockFinance } from "@/mocks/fixtures/finance";
import { seedChats, type MockChats } from "@/mocks/fixtures/messages";
import { seedHealth } from "@/mocks/fixtures/monitoring";
import { seedPatients, type MockPatient } from "@/mocks/fixtures/patients";
import { seedRolesAndUsers } from "@/mocks/fixtures/roles";
import { seedSupport, type MockSupport } from "@/mocks/fixtures/support";
import { seedStaff, type MockStaff } from "@/mocks/fixtures/staff";
import { seedSystemParameters } from "@/mocks/fixtures/systemParameters";
import { seedTenants, type MockTenant } from "@/mocks/fixtures/tenants";
import { seedTraining, type MockTraining } from "@/mocks/fixtures/training";
import { seedVisits, type MockVisit } from "@/mocks/fixtures/visits";

/*
 * The in memory store the mock handlers read and write (spec 0006 AC-18). A
 * change made in mock mode shows until the page reloads. Tests reset it after
 * each test. It never exists in production.
 */

/** What an admin changed in My Profile (spec 0033). */
export type MockAccount = {
    avatarUrl: string | null;
    mfaEnabled: boolean;
    /** The setting a sent code would apply, until it is verified. */
    mfaRequested: boolean | null;
};

export type MockStore = {
    /** Keyed by email; an admin who changed nothing has no entry. */
    accounts: Record<string, MockAccount>;
    roles: Record<Portal, RoleDetail[]>;
    /** Who holds each role, keyed by role id (spec 0007 AC-12). */
    roleUsers: Record<string, AssignedUser[]>;
    /**
     * Every session per portal (spec 0008 AC-21). Null until the sessions
     * group first asks: seeding reads the stub admins, which read this store.
     */
    sessions: Record<Portal, SessionDetail[]> | null;
    /** The tenant's patients, newest first (spec 0031). */
    patients: MockPatient[];
    /** The tenant's visits, latest scheduled first (spec 0017). */
    visits: MockVisit[];
    /** Incidents, doses, scores and reviews (spec 0011). */
    clinical: MockClinical;
    /** Earnings, payouts, mandates, invoices, rates and deductions (spec 0010). */
    finance: MockFinance;
    /** Staff, newest first, and staff types (spec 0012). */
    staff: MockStaff;
    /** Courses and every carer's training record (spec 0030). */
    training: MockTraining;
    /** Subscription plans, newest first (spec 0022). */
    plans: Plan[];
    /** Every version of every plan's rate (spec 0025). */
    billingRates: PlanRate[];
    /** Both portals' support tickets (specs 0016 and 0027). */
    support: MockSupport;
    /** Consent events and NDPR reports (spec 0013). */
    compliance: MockCompliance;
    /** What Platform Health reports, limits included (spec 0024). */
    health: HealthReport;
    /** Conversations with their messages, keyed by conversation id. */
    chats: MockChats;
    /** Every organisation on the platform, newest first (spec 0029). */
    tenants: MockTenant[];
    /** The platform's own admins, newest first (spec 0028). */
    admins: PlatformAdminDetail[];
    /** Platform announcements, newest first (spec 0026). */
    announcements: Announcement[];
    /** The wording of the automated emails (spec 0026). */
    templates: NotificationTemplate[];
    /** The platform wide parameters (spec 0019). */
    systemParameters: SystemParametersView;
    /** When the live map was first asked for; its clock runs from there. */
    liveMapOpenedAt: number | null;
};

function seed(): MockStore {
    return {
        ...seedRolesAndUsers(),
        accounts: {},
        sessions: null,
        patients: seedPatients(),
        visits: seedVisits(),
        clinical: seedClinical(),
        finance: seedFinance(),
        staff: seedStaff(),
        training: seedTraining(),
        plans: [...PLANS_STUB],
        billingRates: seedBillingRates(),
        support: seedSupport(),
        compliance: seedCompliance(),
        health: seedHealth(),
        chats: seedChats(),
        tenants: seedTenants(),
        admins: seedAdmins(),
        announcements: seedAnnouncements(),
        templates: seedTemplates(),
        systemParameters: seedSystemParameters(),
        liveMapOpenedAt: null,
    };
}

let store: MockStore = seed();

export function getMockStore(): MockStore {
    return store;
}

export function resetMockStore(): void {
    store = seed();
}
