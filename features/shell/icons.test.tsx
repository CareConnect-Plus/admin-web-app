import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import * as icons from "./icons";

// covers: spec 0004 AC-8a (the Figma nav icon set: decorative, fixed size,
// colour from currentColor, props spread)

const TWENTY = [
    "PieChartIcon",
    "UserGroupIcon",
    "UsersIcon", // spec 0012, the Staff Management group
    "WalletIcon",
    "MoneyIcon", // spec 0022, Billings
    "HeartBeatIcon",
    "BookOpenIcon", // spec 0030, the Training & LMS group
    "ShieldTickIcon",
    "ChatIcon",
    "MessagesIcon", // spec 0026, the platform Communications group
    "BarChartVIcon",
    "CalendarTickIcon",
    "CalendarAltIcon", // spec 0021, Subscription Renewals
    "SettingsIcon",
    "ChartUpIcon",
    "HeadsetIcon",
    "NewspaperIcon", // spec 0020, Audit Logs
    "ChevronUpDownIcon",
    // The organisation menu
    "UserIcon",
    "BellIcon",
    "PcUserIcon",
    "PcIcon",
    "SignOutIcon",
] as const;

/** Drawn for 16px. */
const SIXTEEN = [
    "ChevronUpIcon",
    "SignOutSolidIcon", // spec 0033, the header account menu
] as const;

const ALL = [...TWENTY, ...SIXTEEN] as const;

function svgOf(name: (typeof ALL)[number], props = {}) {
    const Icon = icons[name];
    const { container } = render(<Icon {...props} />);
    const svg = container.querySelector("svg");
    if (!svg) throw new Error(`${name} rendered no svg`);
    return svg;
}

describe("nav icons", () => {
    it("exports exactly the specced set", () => {
        const exported = Object.keys(icons).filter(key => key.endsWith("Icon"));
        expect(exported.sort()).toEqual([...ALL].sort());
    });

    it.each(ALL)("%s is hidden from assistive tech and not focusable", name => {
        const svg = svgOf(name);
        expect(svg).toHaveAttribute("aria-hidden", "true");
        expect(svg).toHaveAttribute("focusable", "false");
    });

    it.each(TWENTY)("%s is 20 by 20", name => {
        const svg = svgOf(name);
        expect(svg).toHaveAttribute("width", "20");
        expect(svg).toHaveAttribute("height", "20");
    });

    it.each(SIXTEEN)("%s is 16 by 16", name => {
        const svg = svgOf(name);
        expect(svg).toHaveAttribute("width", "16");
        expect(svg).toHaveAttribute("height", "16");
    });

    it.each(ALL)("%s takes its colour from the text colour", name => {
        const painted = [...svgOf(name).querySelectorAll("[fill],[stroke]")]
            .flatMap(el => [el.getAttribute("fill"), el.getAttribute("stroke")])
            .filter(value => value !== null && value !== "none");
        expect(painted.length).toBeGreaterThan(0);
        expect(new Set(painted)).toEqual(new Set(["currentColor"]));
    });

    it.each(ALL)("%s passes its props through to the svg", name => {
        const svg = svgOf(name, { className: "size-5", "data-testid": "x" });
        expect(svg).toHaveClass("size-5");
        expect(svg).toHaveAttribute("data-testid", "x");
    });
});
