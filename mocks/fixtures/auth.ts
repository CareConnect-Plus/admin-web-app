/*
 * The test values the mock sign in reacts to (spec 0006 AC-19). These were
 * the sign in controllers' STUB rules; only the mock auth handlers use them
 * now. The admin each email signs in as comes from `stubMe` (spec 0005).
 */

/** This email is always locked. */
export const LOCKED_EMAIL = "locked@careconnect.test"; // STUB:

/** This password is always wrong. */
export const WRONG_PASSWORD = "Wrong-Pass-123!"; // STUB:

/** This code has always expired. */
export const EXPIRED_CODE = "000000"; // STUB:

/** This code is always wrong. */
export const WRONG_CODE = "111111"; // STUB:
