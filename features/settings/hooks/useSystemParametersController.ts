"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    SYSTEM_PARAMETER_NAMES,
    type SystemParameterName,
    type SystemParameters,
    type SystemParametersInput,
} from "@/features/settings/types";
import { LIMITS } from "@/lib/limits";
import type { SaveResult } from "@/lib/saving";

/** The number boxes, as typed. */
export type SystemParametersValues = Record<SystemParameterName, string>;

/** The whole number typed, or null while the text is not one. */
function toWhole(text: unknown): number | null {
    const value = typeof text === "string" ? text.trim() : "";
    return /^\d+$/.test(value) ? Number(value) : null;
}

/** With no documented range, 1 or more, and the API has the last word. */
function whole(
    unit: "minutes" | "hours" | "days",
    { min, max }: { min: number; max?: number } = { min: 1 },
) {
    const range = max === undefined ? `${min} or more` : `${min} to ${max}`;
    return Yup.string().test(
        "whole",
        `Enter whole ${unit}, ${range}`,
        value => {
            const figure = toWhole(value);
            return (
                figure !== null &&
                figure >= min &&
                (max === undefined || figure <= max)
            );
        },
    );
}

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

const RANGE = LIMITS.systemParameters;

/** The ranges the API documents, and L1 < L2 < L3 (spec 0019). */
export const systemParametersSchema = Yup.object({
    superAdminTimeoutMinutes: whole("minutes", RANGE.superAdminTimeoutMinutes),
    tenantAdminTimeoutMinutes: whole("minutes"),
    superAdminInviteHours: whole("hours", RANGE.superAdminInviteHours),
    tenantInviteDays: whole("days", RANGE.tenantInviteDays),
    gracePeriodDays: whole("days", RANGE.gracePeriodDays),
    bleInactivityHours: whole("hours", RANGE.bleInactivityHours),
    dashboardRefreshMinutes: whole("minutes", RANGE.dashboardRefreshMinutes),
    l1EscalationHours: whole("hours", RANGE.l1EscalationHours),
    l2EscalationHours: longerThan(whole("hours"), "l1EscalationHours", "L1"),
    l3EscalationHours: longerThan(whole("hours"), "l2EscalationHours", "L2"),
});

const mapNames = <To>(convert: (name: SystemParameterName) => To) =>
    Object.fromEntries(
        SYSTEM_PARAMETER_NAMES.map(name => [name, convert(name)]),
    ) as Record<SystemParameterName, To>;

/** A parameter the API has no value for starts as an empty box. */
const toValues = (parameters: SystemParameters): SystemParametersValues =>
    mapNames(name => String(parameters[name] ?? ""));

/**
 * The System Parameters form. It starts again whenever `opened` changes, which
 * is after a save or a reload, or a refresh while nothing is being edited.
 */
export function useSystemParametersController({
    opened,
    onSave,
}: {
    /** The values the form starts from. */
    opened: SystemParameters;
    onSave: (input: SystemParametersInput) => Promise<SaveResult>;
}) {
    const formik = useFormik<SystemParametersValues>({
        initialValues: toValues(opened),
        enableReinitialize: true,
        validationSchema: systemParametersSchema,
        onSubmit: async (values, { resetForm, setStatus }) => {
            // Enter in a box submits too, even with nothing changed.
            if (!formik.dirty) return;
            setStatus(undefined);
            // The schema has already refused anything that is not a number.
            const input = mapNames(name => toWhole(values[name])!);
            const result = await onSave(input);
            if (result === "saved") resetForm({ values: toValues(input) });
            else if (typeof result === "object") setStatus(result.refused);
        },
    });

    return {
        formik,
        dirty: formik.dirty,
        isLoading: formik.isSubmitting,
        /** Why the server refused the values. It may not say which one. */
        refused: formik.status as string | undefined,
    };
}
