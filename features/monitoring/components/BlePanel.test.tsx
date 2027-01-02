import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BlePanel } from "./BlePanel";

// covers: spec 0024 AC-6, BLE totals

const SYNC = { devices: 3842, inSync: 3781, syncPercent: 98.4 };

function renderPanel(
    props: Partial<React.ComponentProps<typeof BlePanel>> = {},
) {
    render(<BlePanel sync={SYNC} minSyncPercent={94} {...props} />);
}

/** Every label and value in the panel, in order. */
const entries = () =>
    screen
        .getAllByRole("term")
        .map(term => [term.textContent, term.nextElementSibling!.textContent]);

describe("BlePanel", () => {
    it("lists the totals, naming no device or tenant", () => {
        // A server that sends names must not get them onto the page.
        const sync = { ...SYNC, deviceName: "Beacon 7", tenantName: "Lagoon" };
        renderPanel({ sync });

        expect(screen.getByText("98.4%")).toBeInTheDocument();
        // The whole list, so an extra entry fails too.
        expect(entries()).toEqual([
            ["Devices", "3,842"],
            ["In sync", "3,781"],
            ["Out of sync", "61"],
        ]);
        expect(screen.queryByText(/Beacon 7|Lagoon/)).not.toBeInTheDocument();
    });

    it("is Critical only below the sync limit", () => {
        renderPanel({ minSyncPercent: 98.4 });
        expect(screen.getByText("Healthy")).toBeInTheDocument();

        renderPanel({ minSyncPercent: 98.5 });
        expect(screen.getByText("Critical")).toBeInTheDocument();
    });

    it("gives no status without sync readings", () => {
        renderPanel({ sync: null });

        expect(screen.getAllByText("Not available")).toHaveLength(4);
        expect(screen.queryByText(/Healthy|Critical/)).not.toBeInTheDocument();
    });
});
