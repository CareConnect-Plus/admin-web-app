import { describe, expect, it } from "vitest";

import type { MapPin } from "@/features/visits/types";
import {
    countVisits,
    isLocated,
    needsAttention,
} from "@/features/visits/visitLabels";

// covers: spec 0017 AC-17 (each visit is one of three states, tested in order)

const pin = (changes: Partial<MapPin> = {}) =>
    ({
        visitId: "v",
        visitStatus: "ACTIVE",
        locationSource: "CHECK_IN",
        livenessStatus: "VERIFIED",
        latitude: 6.6,
        longitude: 3.35,
        ...changes,
    }) as MapPin;
const CONCERN = { livenessStatus: "NEEDS_ATTENTION" };

describe("needsAttention", () => {
    it("is a visit on site that has not passed its check", () => {
        expect(needsAttention(pin(CONCERN))).toBe(true);
    });

    it.each([
        ["its status is COMPLETED", { visitStatus: "COMPLETED" }],
        ["its position is from check out", { locationSource: "CHECK_OUT" }],
    ])("is never a checked out visit: %s", (_why, changes) => {
        expect(needsAttention(pin({ ...CONCERN, ...changes }))).toBe(false);
    });

    it.each(["VERIFIED", "PENDING", "NOT_RECORDED", "A_NEW_WORD", null])(
        "does not raise a concern for %s",
        livenessStatus => {
            expect(needsAttention(pin({ livenessStatus }))).toBe(false);
        },
    );
});

describe("countVisits", () => {
    it("is all zeros with no visits", () => {
        expect(countVisits([])).toEqual({
            active: 0,
            checkedIn: 0,
            checkedOut: 0,
            livenessConcerns: 0,
        });
    });

    it("counts each visit once, and concerns as active", () => {
        const visits = [
            pin(),
            pin({ livenessStatus: "PENDING" }),
            pin({ livenessStatus: null }),
            pin(CONCERN),
            pin({ visitStatus: "COMPLETED" }),
            pin({ ...CONCERN, locationSource: "CHECK_OUT" }),
        ];
        expect(countVisits(visits)).toEqual({
            active: 4,
            checkedIn: 3,
            checkedOut: 2,
            livenessConcerns: 1,
        });
    });
});

describe("isLocated", () => {
    it("accepts a position at zero, and refuses a missing half", () => {
        expect(isLocated(pin({ latitude: 0, longitude: 0 }))).toBe(true);
        expect(isLocated(pin({ longitude: null }))).toBe(false);
        expect(isLocated(pin({ locationSource: "UNAVAILABLE" }))).toBe(false);
    });
});
