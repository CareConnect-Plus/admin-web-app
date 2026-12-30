import type { Plan } from "@/features/plans/types";

/*
 * STUB: subscription plans until `GET /sys/plans` and `GET /sys/plans/summary`
 * can be used. Shapes follow the wire schemas, and figures and cards follow
 * the Figma (node 4604:117517). Replace this module with the two queries.
 *
 * To see the empty screen (node 4604:117707), point the two STUB exports at
 * the bottom at their EMPTY versions.
 */

const FIGMA_PLANS: Plan[] = [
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

export const EMPTY_PLANS: Plan[] = []; // STUB:
export const EMPTY_MONTHLY_REVENUE = 0; // STUB:

export const PLANS_STUB = FIGMA_PLANS; // STUB: or EMPTY_PLANS
export const MONTHLY_REVENUE_STUB = 2350000; // STUB: or EMPTY_MONTHLY_REVENUE
