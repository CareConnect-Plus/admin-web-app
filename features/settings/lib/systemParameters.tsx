import {
    SYSTEM_PARAMETER_NAMES,
    type SystemParameterName,
    type SystemParameters,
    type SystemParametersInput,
} from "@/features/settings/types";
import type { Question } from "@/hooks/useQuestion";

/*
 * How System Parameters are named and written out (spec 0019), for the page and
 * for the question before a save. Their order is `SYSTEM_PARAMETER_NAMES`.
 */

type ParameterDetails = { label: string; unit: "minute" | "hour" | "day" };

export const PARAMETER_DETAILS: Record<SystemParameterName, ParameterDetails> =
    {
        superAdminTimeoutMinutes: {
            label: "Super Admin Session Timeout",
            unit: "minute",
        },
        tenantAdminTimeoutMinutes: {
            label: "Tenant Admin Session Timeout",
            unit: "minute",
        },
        superAdminInviteHours: {
            label: "Super Admin Invite Expiry",
            unit: "hour",
        },
        tenantInviteDays: { label: "Tenant Invite Expiry", unit: "day" },
        gracePeriodDays: {
            label: "Subscription Expiry Grace Period",
            unit: "day",
        },
        bleInactivityHours: {
            label: "BLE Inactivity Alert Threshold",
            unit: "hour",
        },
        dashboardRefreshMinutes: {
            label: "Dashboard Refresh Interval",
            unit: "minute",
        },
        l1EscalationHours: { label: "L1 Escalation Threshold", unit: "hour" },
        l2EscalationHours: { label: "L2 Escalation Threshold", unit: "hour" },
        l3EscalationHours: { label: "L3 Escalation Threshold", unit: "hour" },
    };

/** "1 minute", "30 minutes", or null when the API has no value. */
export function withUnit(name: SystemParameterName, value: number | null) {
    if (value === null) return null;
    return `${value} ${PARAMETER_DETAILS[name].unit}${value === 1 ? "" : "s"}`;
}

export const sameParameters = (a: SystemParameters, b: SystemParameters) =>
    SYSTEM_PARAMETER_NAMES.every(name => a[name] === b[name]);

/** What the changes could do to people right away. */
function warningsFor(now: SystemParameters, input: SystemParametersInput) {
    const shorter = (name: SystemParameterName) => {
        const before = now[name];
        return before !== null && input[name] < before;
    };
    const warnings: string[] = [];
    if (
        shorter("superAdminTimeoutMinutes") ||
        shorter("tenantAdminTimeoutMinutes")
    )
        warnings.push(
            "A shorter session timeout can sign out admins who are idle now.",
        );
    // Setting 0 warns even when the API had no value before.
    if (input.gracePeriodDays === 0 && now.gracePeriodDays !== 0)
        warnings.push(
            "With 0 days, organisations get no grace once their subscription ends.",
        );
    else if (shorter("gracePeriodDays"))
        warnings.push(
            "A shorter grace period can suspend organisations sooner.",
        );
    return warnings;
}

/** Asked before every save. `now` is what the server has at this moment. */
export function saveQuestion(
    now: SystemParameters,
    input: SystemParametersInput,
): Question {
    const changed = SYSTEM_PARAMETER_NAMES.filter(
        name => now[name] !== input[name],
    );
    return {
        title: "Save these changes?",
        text: (
            <div className="flex flex-col gap-3">
                <p>They apply to every organisation within 20 seconds.</p>
                <ul className="text-foreground flex list-disc flex-col gap-1 pl-5">
                    {changed.map(name => (
                        <li key={name}>
                            {PARAMETER_DETAILS[name].label}:{" "}
                            {withUnit(name, now[name]) ?? "Not provided"} to{" "}
                            {withUnit(name, input[name])}
                        </li>
                    ))}
                </ul>
                {warningsFor(now, input).map(warning => (
                    <p key={warning} className="text-foreground font-medium">
                        {warning}
                    </p>
                ))}
            </div>
        ),
        confirmLabel: "Save changes",
    };
}
