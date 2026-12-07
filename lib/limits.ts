/*
 * Every field limit in one place (spec 0005, AC-14). Forms read these in their
 * yup schemas (`.max(LIMITS.shift.cancelReason)`) and pass them to the input's
 * `maxLength` and character counter. `lib/limits.test.ts` checks each one
 * against `lib/api/openapi.json`, so a backend change fails the test suite.
 * Money precision and other FRD limits join this file when their endpoints
 * exist.
 */
export const LIMITS = {
    session: {
        /** Only described in the doc, not machine readable yet. */
        idleTimeoutMinutes: { min: 5, max: 720 },
    },
    shift: {
        cancelReason: 500,
        serviceType: 100,
    },
    kyc: {
        decisionReason: 1000,
    },
    certificate: {
        reviewNote: 1000,
    },
    competency: {
        title: 200,
        description: 1000,
        details: 2000,
    },
    carePlan: {
        approvedBy: 200,
    },
} as const;
