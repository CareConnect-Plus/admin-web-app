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
    /**
     * Characters after trimming (spec 0007 AC-5). From the API error docs;
     * the snapshot has no `maxLength` for them yet.
     */
    role: {
        name: { min: 2, max: 60 },
        description: { min: 1, max: 500 },
    },
    /**
     * Only described in the doc. The shortest length is the sign in rule
     * (`meetsPasswordRules`), which is stricter than the API's 8.
     */
    password: { min: 12, max: 72 },
} as const;
