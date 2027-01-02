import { describe, expect, it } from "vitest";

import openapi from "@/lib/api/openapi.json";

import { LIMITS } from "./limits";

// covers: spec 0005 AC-14 (limits match the snapshot)

/** Each numeric limit's dotted path, and the wire schema and field it comes from. */
const LIMIT_SOURCES: Record<string, [schemaName: string, fieldName: string]> = {
    "shift.cancelReason": ["Cancel", "reason"],
    "shift.serviceType": ["ShiftOffer", "serviceType"],
    "kyc.decisionReason": ["Decision", "reason"],
    "certificate.reviewNote": ["CertificateReview", "note"],
    "competency.title": ["CompetencyBody", "title"],
    "competency.description": ["CompetencyBody", "description"],
    "competency.details": ["CompetencyBody", "details"],
    "carePlan.approvedBy": ["PlanApproval", "approvedBy"],
};

type Property = { maxLength?: number; description?: string };
const schemas = openapi.components.schemas as unknown as Record<
    string,
    { properties?: Record<string, Property> }
>;

function limitAt(path: string): unknown {
    return path
        .split(".")
        .reduce<unknown>(
            (node, key) => (node as Record<string, unknown>)?.[key],
            LIMITS,
        );
}

/** Every dotted path to a number in LIMITS, skipping ranges. */
function numericPaths(node: object, prefix = ""): string[] {
    return Object.entries(node).flatMap(([key, value]) => {
        const path = prefix ? `${prefix}.${key}` : key;
        if (typeof value === "number") return [path];
        if ("min" in value) return [];
        return numericPaths(value, path);
    });
}

describe("LIMITS", () => {
    for (const [path, [schemaName, fieldName]] of Object.entries(
        LIMIT_SOURCES,
    )) {
        it(`${path} matches ${schemaName}.${fieldName} maxLength`, () => {
            const property = schemas[schemaName]?.properties?.[fieldName];
            expect(property, `${schemaName}.${fieldName}`).toBeDefined();
            expect(limitAt(path)).toBe(property?.maxLength);
        });
    }

    it("has a wire source for every numeric limit", () => {
        expect(numericPaths(LIMITS).sort()).toEqual(
            Object.keys(LIMIT_SOURCES).sort(),
        );
    });

    it("keeps the documented session idle timeout range", () => {
        // The snapshot has no machine readable bound, only a description.
        expect(LIMITS.session.idleTimeoutMinutes).toEqual({ min: 5, max: 720 });
    });

    it("keeps the system parameter ranges the API describes", () => {
        // From the field descriptions, such as "Optional. 1 to 720."
        const described = Object.entries(
            schemas.Parameters?.properties ?? {},
        ).flatMap(([name, { description }]) => {
            const range = /(\d+) to (\d+)/.exec(description ?? "");
            return range
                ? [[name, { min: Number(range[1]), max: Number(range[2]) }]]
                : [];
        });
        expect(LIMITS.systemParameters).toEqual(Object.fromEntries(described));
    });

    it("keeps the documented role name and description lengths", () => {
        // From the API error docs (spec 0007); the snapshot has no maxLength.
        expect(LIMITS.role).toEqual({
            name: { min: 2, max: 60 },
            description: { min: 1, max: 500 },
        });
    });

    it("keeps the longest password the API accepts", () => {
        // From the `ChangePasswordInput` description (spec 0033).
        expect(LIMITS.password).toEqual({ min: 12, max: 72 });
    });

    it("exposes nested values", () => {
        expect(LIMITS.shift.cancelReason).toBe(500);
    });
});
