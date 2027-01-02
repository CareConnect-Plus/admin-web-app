import { describe, expect, it } from "vitest";

import type { AuditEvent } from "@/features/audit/types";
import { MOCK_AUDIT_LOG } from "@/mocks/fixtures/audit";

import { entityLabel, entityTypeLabel } from "./auditText";

// covers: spec 0020 AC-2 (an entity shows its name, never a raw ID)

const UUID = "a0000000-0000-4000-8000-000000000009";
const label = (entity: Partial<AuditEvent>) =>
    entityLabel({
        ...MOCK_AUDIT_LOG[0].event,
        entity: "TENANT",
        entityName: null,
        entityId: null,
        ...entity,
    });

describe("entityLabel", () => {
    it.each([
        ["Apex (TEN-1011)", { entityName: "Apex", entityId: "TEN-1011" }],
        ["Apex", { entityName: "Apex", entityId: UUID }],
        ["Apex", { entityName: "Apex" }],
        ["Tenant", { entityId: UUID }],
        ["Tenant", {}],
        [null, { entity: null, entityId: UUID }],
    ])("is %j", (expected, entity) => {
        expect(label(entity)).toBe(expected);
    });
});

describe("entityTypeLabel", () => {
    it("reads well for a code the app has never seen", () => {
        expect(entityTypeLabel("PLATFORM_CONFIG")).toBe("Platform Config");
        expect(entityTypeLabel("BILLING_RATE_TIER")).toBe("Billing Rate Tier");
    });
});
