/*
 * The test values the mock sign in reacts to (spec 0002 AC-19). Only the mock
 * auth handlers use them. The admin each email signs in as comes from
 * `stubMe` (spec 0005).
 */

/** This email is locked after too many failed logins (429). */
export const LOCKED_EMAIL = "locked@careconnect.test"; // STUB:

/** This email's account is disabled (403). */
export const DISABLED_EMAIL = "disabled@careconnect.test"; // STUB:

/** This email's organisation is suspended (403). */
export const SUSPENDED_EMAIL = "suspended@careconnect.test"; // STUB:

/** This email belongs to several organisations (409). */
export const MULTI_ORG_EMAIL = "multi@careconnect.test"; // STUB:

/** This password is always wrong. */
export const WRONG_PASSWORD = "Wrong-Pass-123!"; // STUB:

/** The code every mock challenge carries as `devCode`. Any code but the ones below works. */
export const MOCK_DEV_CODE = "123456"; // STUB:

/** This code has always expired. */
export const EXPIRED_CODE = "000000"; // STUB:

/** This code is always wrong. */
export const WRONG_CODE = "111111"; // STUB:

/** This code ends the challenge as no longer valid. */
export const STALE_CODE = "222222"; // STUB:

/** This code counts as the 5th wrong code (429). */
export const LOCKOUT_CODE = "333333"; // STUB:

/** The organisations `MULTI_ORG_EMAIL` belongs to. */
export const MULTI_ORG_ORGANISATIONS = [
    { tenantSlug: "sunrise-care", name: "Sunrise Care" },
    { tenantSlug: "harbour-homecare", name: "Harbour Homecare" },
]; // STUB:
