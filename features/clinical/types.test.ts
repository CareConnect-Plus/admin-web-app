import { describe, expect, expectTypeOf, it } from "vitest";

import type {
    Activity,
    Attachment,
    Biometrics,
    ClinicalThresholds,
    Device,
    DeviceDetail,
    DoseDetail,
    DoseRow,
    EmarSummary,
    EwsComponent,
    EwsDetail,
    EwsReading,
    EwsRow,
    EwsSummary,
    IncidentDetail,
    IncidentRow,
    IncidentSummary,
    Interaction,
    Review,
    ReviewCycle,
    ReviewDetail,
    ReviewSummary,
    REVIEW_CYCLES,
} from "@/features/clinical/types";
import type { components } from "@/lib/api/openapi";
import type { Schema } from "@/lib/api/types";

// covers: spec 0005 AC-6 (wire keys) for Clinical Management

type SameKeys<T, Name extends keyof components["schemas"]> = [
    keyof T,
    keyof Schema<Name>,
] extends [keyof Schema<Name>, keyof T]
    ? true
    : false;

describe("clinical domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<
            [
                SameKeys<Activity, "Activity">,
                SameKeys<Attachment, "Attachment">,
                SameKeys<Biometrics, "Biometrics">,
                SameKeys<ClinicalThresholds, "ClinicalThresholds">,
                SameKeys<Device, "Device">,
                SameKeys<DeviceDetail, "DeviceDetail">,
                SameKeys<DoseDetail, "DoseDetail">,
                SameKeys<DoseRow, "DoseRow">,
                SameKeys<EmarSummary, "EmarSummary">,
                SameKeys<EwsComponent, "EwsComponent">,
                SameKeys<EwsDetail, "EwsDetail">,
                SameKeys<EwsReading, "EwsReading">,
                SameKeys<EwsRow, "EwsRow">,
                SameKeys<EwsSummary, "EwsSummary">,
                SameKeys<IncidentDetail, "IncidentDetail">,
                SameKeys<IncidentRow, "IncidentRow">,
                SameKeys<Interaction, "Interaction">,
                SameKeys<IncidentSummary, "LogSummary">,
                SameKeys<Review, "Review">,
                SameKeys<ReviewDetail, "ReviewDetail">,
                SameKeys<ReviewSummary, "ReviewSummary">,
            ][number]
        >().toEqualTypeOf<true>();
        expectTypeOf<
            (typeof REVIEW_CYCLES)[number]
        >().toEqualTypeOf<ReviewCycle>();
        expect(true).toBe(true);
    });
});
