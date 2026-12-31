import { describe, expect, it } from "vitest";

import { formatCountdown, maskEmail, splitName } from "./profileLabels";

describe("profile labels", () => {
    it.each([
        ["Helen Adeyemi", "Helen", "Adeyemi"],
        ["  Ada  Grace Obi ", "Ada", "Grace Obi"],
        ["Helen", "Helen", ""],
        ["", "", ""],
    ])("splits %j", (fullName, firstName, lastName) => {
        expect(splitName(fullName)).toEqual({ firstName, lastName });
    });

    it.each([
        ["helenadeyemi@brightcare.com", "h***i@brightcare.com"],
        ["al@brightcare.com", "a***@brightcare.com"],
        ["", "your email"],
    ])("masks %j", (email, masked) => {
        expect(maskEmail(email)).toBe(masked);
    });

    it.each([
        [60, "01:00"],
        [59, "00:59"],
        [0, "00:00"],
    ])("formats %i seconds", (seconds, text) => {
        expect(formatCountdown(seconds)).toBe(text);
    });
});
