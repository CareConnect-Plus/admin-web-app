import { describe, expect, it } from "vitest";

import { consentMethod, consentType } from "./complianceLabels";

// covers: spec 0013 AC-15 and the Value sourcing table (consent type, method)

describe("consentType", () => {
    it.each([
        [
            "the API's own words first",
            "Care plan consent",
            "CARE",
            "Care plan consent",
        ],
        [
            "the app's words for a known code",
            null,
            "DEVICE_DATA_INTEGRATION",
            "Device/Data Integration",
        ],
        [
            "a code the app does not know as it came",
            null,
            "RESEARCH_USE",
            "RESEARCH_USE",
        ],
        ["an empty category as missing", "", "CARE", "Care Consent"],
        ["nothing at all as not recorded", null, null, "Not recorded"],
    ])("shows %s", (_, category, code, shown) =>
        expect(consentType({ category, code })).toBe(shown),
    );
});

describe("consentMethod", () => {
    it.each([
        ["DIGITAL", "Digital"],
        ["IN_PERSON", "In-person"],
        [null, "Not recorded"],
    ])("reads %s as %s", (method, shown) =>
        expect(consentMethod(method)).toBe(shown),
    );
});
