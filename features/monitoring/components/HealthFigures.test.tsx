import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { MOCK_THRESHOLDS, seedHealth } from "@/mocks/fixtures/monitoring";

import { HealthFigures } from "./HealthFigures";

// covers: spec 0024 AC-2, the four headline cards

const renderFigures = (change: Partial<ReturnType<typeof seedHealth>>) =>
    render(
        <HealthFigures
            health={{ ...seedHealth(), ...change }}
            limits={MOCK_THRESHOLDS}
        />,
    );
const cards = () =>
    screen.getAllByRole("term").map(term => term.parentElement!.textContent);

it("says what is wrong with each judged figure, and never judges sessions", () => {
    renderFigures({
        successPercent: 99.89,
        averageResponseMs: 301,
        bleSync: { devices: 100, inSync: 93, syncPercent: 93 },
        activeAdminSessions: 0,
    });
    expect(cards()).toEqual([
        "API success rate99.89%Below the 99.9% limit",
        "Avg response time301msAbove the 300ms limit",
        "BLE device sync rate93%Below the 94% limit",
        "Active admin sessions0",
    ]);
});

it("treats zero as a figure, not as missing", () => {
    renderFigures({ successPercent: 0, averageResponseMs: 0 });
    expect(cards().slice(0, 2)).toEqual([
        "API success rate0%Below the 99.9% limit",
        "Avg response time0ms",
    ]);
});
