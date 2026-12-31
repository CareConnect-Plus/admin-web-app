import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { TenantUsage } from "@/features/tenants/types";

import { OperationalMetrics } from "./OperationalMetrics";

// covers: spec 0032 AC-3. The tenant detail tests cover a fall in visits and none today.

const USAGE: TenantUsage = {
    activePatients: 1240,
    maxPatients: 1500,
    activeCarers: 480,
    maxCarers: 600,
    visitsToday: 1120,
    visitsYesterday: 1075,
};

const show = (usage: Partial<TenantUsage>, planName: string | null = null) =>
    render(
        <OperationalMetrics
            usage={{ ...USAGE, ...usage }}
            planName={planName}
        />,
    );

describe("OperationalMetrics", () => {
    it("says so when the plan has no limits, and shows none", () => {
        show({ maxPatients: null, maxCarers: null }, "Enterprise");

        expect(
            screen.getByText("No patient limit on Enterprise"),
        ).toBeInTheDocument();
        expect(screen.getByText("No carer limit")).toBeInTheDocument();
        expect(screen.queryByText(/^of /)).not.toBeInTheDocument();
    });

    it("leaves the plan out when there is none", () => {
        show({});

        expect(screen.getByText("260 slots remaining")).toBeInTheDocument();
    });

    it("never goes below 0 when usage is over the limit", () => {
        show({ maxPatients: 1000, maxCarers: 400 });

        expect(screen.getByText("0 slots remaining")).toBeInTheDocument();
        expect(screen.getByText("0 carer seats available")).toBeInTheDocument();
    });

    it("gives no percentage when there were no visits yesterday", () => {
        show({ visitsYesterday: 0 });

        expect(screen.getByText("No visits yesterday")).toBeInTheDocument();
        expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    });
});
