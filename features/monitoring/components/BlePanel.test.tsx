import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HEALTHY_STUB } from "@/features/monitoring/stubs/health";

import { BlePanel } from "./BlePanel";

// covers: spec 0024 AC-6, BLE totals and failure reasons

const { ble, bleSync } = HEALTHY_STUB;

function renderPanel(props: Partial<React.ComponentProps<typeof BlePanel>>) {
    render(
        <BlePanel ble={ble} sync={bleSync} minSyncPercent={94} {...props} />,
    );
}

/** Every label and value in the panel, in order. */
const entries = () =>
    screen
        .getAllByRole("term")
        .map(term => [term.textContent, term.nextElementSibling!.textContent]);

describe("BlePanel", () => {
    it("lists the totals and failure reasons, naming no device or tenant", () => {
        // A server that sends names must not get them onto the page.
        const failure = {
            reason: "Handshake timeout",
            events: 1038,
            deviceName: "Beacon 7",
            tenantName: "Lagoon Care",
        };
        renderPanel({
            ble: {
                ...ble,
                failures: [
                    failure,
                    { reason: "Gateway retry exhausted", events: 1 },
                ],
            },
        });

        expect(screen.getByText("97.4%")).toBeInTheDocument();
        // The whole list, so an extra entry fails too.
        expect(entries()).toEqual([
            ["Sync success", "98.4%"],
            ["Avg latency", "1.8s"],
            ["Active devices", "3,842"],
            ["Handshake timeout", "1,038 events"],
            ["Gateway retry exhausted", "1 event"],
        ]);
        expect(
            screen.queryByText(/Beacon 7|Lagoon Care/),
        ).not.toBeInTheDocument();
    });

    it("says when there were no failures", () => {
        renderPanel({ ble: { ...ble, failures: [] } });

        expect(screen.getByText("No failures")).toBeInTheDocument();
    });

    it("is Critical only below the sync limit", () => {
        renderPanel({ minSyncPercent: 98.4 });
        expect(screen.getByText("Healthy")).toBeInTheDocument();

        renderPanel({ minSyncPercent: 98.5 });
        expect(screen.getByText("Critical")).toBeInTheDocument();
    });

    it("gives no status without sync readings", () => {
        renderPanel({ sync: null });

        expect(screen.getAllByText("Not available")).toHaveLength(2);
        expect(screen.queryByText(/Healthy|Critical/)).not.toBeInTheDocument();
    });
});
