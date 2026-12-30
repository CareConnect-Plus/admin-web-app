"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { SystemParameters } from "@/features/settings/stubs/systemParameters";

export type SystemParameterName = keyof SystemParameters;

/** The number boxes, as typed. */
export type SystemParametersValues = Record<SystemParameterName, string>;

const WHOLE_NUMBER = /^\d+$/;

/** The number typed, or null while the text is not a whole number above 0. */
function toWhole(text: unknown): number | null {
    const value = typeof text === "string" ? text.trim() : "";
    return WHOLE_NUMBER.test(value) && Number(value) > 0 ? Number(value) : null;
}

const whole = (message: string) =>
    Yup.string().test("whole", message, value => toWhole(value) !== null);

/** An escalation tier must wait longer than the tier below it. */
const longerThan = (
    schema: Yup.StringSchema,
    lower: SystemParameterName,
    tier: string,
) =>
    schema.test(
        "order",
        `Enter more hours than the ${tier} threshold`,
        (value, context) => {
            const own = toWhole(value);
            const below = toWhole(context.parent[lower]);
            // A box that is not a number shows its own message instead.
            return own === null || below === null || own > below;
        },
    );

const MINUTES = "Enter whole minutes, 1 or more";
const HOURS = "Enter whole hours, 1 or more";
const DAYS = "Enter whole days, 1 or more";

/**
 * Whole numbers above 0, and L1 < L2 < L3 (spec 0019). The upper limits are
 * not decided yet, so none are checked.
 */
export const systemParametersSchema = Yup.object({
    superAdminSessionTimeout: whole(MINUTES),
    tenantAdminSessionTimeout: whole(MINUTES),
    superAdminInviteExpiry: whole(HOURS),
    tenantInviteExpiry: whole(DAYS),
    subscriptionGracePeriod: whole(DAYS),
    bleInactivityThreshold: whole(HOURS),
    dashboardRefreshInterval: whole(MINUTES),
    l1EscalationThreshold: whole(HOURS),
    l2EscalationThreshold: longerThan(
        whole(HOURS),
        "l1EscalationThreshold",
        "L1",
    ),
    l3EscalationThreshold: longerThan(
        whole(HOURS),
        "l2EscalationThreshold",
        "L2",
    ),
});

function mapParameters<From, To>(
    source: Record<SystemParameterName, From>,
    convert: (value: From) => To,
) {
    return Object.fromEntries(
        Object.entries<From>(source).map(([name, value]) => [
            name,
            convert(value),
        ]),
    ) as Record<SystemParameterName, To>;
}

const toValues = (parameters: SystemParameters): SystemParametersValues =>
    mapParameters(parameters, String);

/**
 * The System Parameters form. `onSave` runs the (stubbed) request with the
 * numbers; reject to keep the edits. What was saved becomes the new baseline,
 * so Save greys out again and Cancel returns to it.
 */
export function useSystemParametersController({
    parameters,
    onSave,
}: {
    parameters: SystemParameters;
    onSave: (parameters: SystemParameters) => Promise<void>;
}) {
    const formik = useFormik<SystemParametersValues>({
        initialValues: toValues(parameters),
        validationSchema: systemParametersSchema,
        onSubmit: async (values, helpers) => {
            const next = mapParameters(values, text => Number(text.trim()));
            await onSave(next);
            helpers.resetForm({ values: toValues(next) });
        },
    });

    return { formik, dirty: formik.dirty, isLoading: formik.isSubmitting };
}
