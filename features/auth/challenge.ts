import type { Challenge } from "@/features/auth/types";
import { apiConfig } from "@/lib/api/config";

/** The masked email a challenge was sent to, or "your email" when it is empty. */
export function sentTo(challenge: Pick<Challenge, "maskedEmail">): string {
    return challenge.maskedEmail?.trim() || "your email";
}

/**
 * Prints the emailed code to the console on dev (spec 0002 AC-14). Call it
 * once, where a challenge arrives (login or resend). Never in production, and
 * never on screen.
 */
export function logDevCode(challenge: Challenge): void {
    // NODE_ENV too: a production build without NEXT_PUBLIC_APP_ENV would
    // otherwise default to "development" and print a live code.
    if (
        !challenge.devCode ||
        apiConfig.appEnv === "production" ||
        process.env.NODE_ENV === "production"
    )
        return;
    // STUB: until the backend sends real email; remove with `devCode`.
    console.info(
        `[dev] Sign in code for ${sentTo(challenge)}: ${challenge.devCode}`,
    ); // STUB:
}
