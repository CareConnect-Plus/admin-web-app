import type { Plan } from "@/features/plans/types";

/*
 * STUB: the plans the mock `plans` group starts with (spec 0022). Figures and
 * cards follow the Figma (node 4604:117517). The Subscription Plans page reads
 * the API. Billing rates and announcements still read this module, until their
 * own endpoints are connected.
 */

export const PLANS_STUB: Plan[] = [
    // STUB:
    {
        id: "stub-plan-enterprise",
        code: "ENTERPRISE",
        name: "Enterprise",
        visitHoursCap: 8,
        maxCarers: 800,
        maxPatients: 2000,
        features: [
            "EMAR",
            "TRAINING_LMS",
            "ADVANCED_REPORTING",
            "IOT_INTEGRATION",
        ],
        status: "ACTIVE",
        monthlyFee: 450000,
        annualFee: 4860000,
        assignedTenants: 2,
        createdAt: "2026-04-14T09:00:00Z",
        updatedAt: null,
    },
    {
        id: "stub-plan-professional",
        code: "PROFESSIONAL",
        name: "Professional",
        visitHoursCap: 6,
        maxCarers: 400,
        maxPatients: 1000,
        features: ["EMAR", "TRAINING_LMS", "ADVANCED_REPORTING"],
        status: "ACTIVE",
        monthlyFee: 185000,
        annualFee: 1998000,
        assignedTenants: 2,
        createdAt: "2026-04-13T09:00:00Z",
        updatedAt: null,
    },
    {
        id: "stub-plan-starter",
        code: "STARTER",
        name: "Starter",
        visitHoursCap: 4,
        maxCarers: 100,
        maxPatients: 250,
        features: ["EMAR"],
        status: "ACTIVE",
        monthlyFee: 75000,
        annualFee: 810000,
        assignedTenants: 1,
        createdAt: "2026-04-12T09:00:00Z",
        updatedAt: null,
    },
    {
        id: "stub-plan-legacy",
        code: "LEGACY",
        name: "Legacy Domiciliary",
        visitHoursCap: 6,
        maxCarers: 10,
        maxPatients: 60,
        features: ["EMAR", "TRAINING_LMS"],
        status: "ARCHIVED",
        monthlyFee: 95000,
        annualFee: 1026000,
        assignedTenants: 0,
        createdAt: "2025-02-03T09:00:00Z",
        updatedAt: null,
    },
];

export const MONTHLY_REVENUE_STUB = 2350000; // STUB:
