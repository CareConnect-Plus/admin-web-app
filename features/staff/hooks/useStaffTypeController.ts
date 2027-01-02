"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useFormik } from "formik";
import * as Yup from "yup";

import { pickersQueries } from "@/features/pickers/api/pickersQueries";
import { staffQueries } from "@/features/staff/api/staffQueries";
import { fieldOf, STAFF_TYPE_REFUSALS } from "@/features/staff/lib/refusals";
import { distinctNames } from "@/features/staff/lib/staffRecords";
import { STAFF_LIMITS } from "@/features/staff/rules";
import type { StaffType, StaffTypeInput } from "@/features/staff/types";
import { formatMoney } from "@/lib/format";
import { LIMITS } from "@/lib/limits";
import type { SaveResult } from "@/lib/saving";

export type StaffTypeValues = {
    name: string;
    description: string;
    payBandIds: string[];
    competencies: string[];
    /** A competency typed but not added yet. Saving adds it. */
    draft: string;
};

/** At most `max` characters, unless it is the longer text already saved. */
const limited = (max: number, saved: string | null | undefined) =>
    Yup.string()
        .trim()
        .test(
            "length",
            `Use ${max} characters or fewer`,
            value => (value ?? "").length <= max || value === saved?.trim(),
        );

/** Adds a name, unless it is blank or already there in any capitals. */
const withName = (names: readonly string[], text: string) => {
    const name = text.trim();
    const known = names.some(
        other => other.toLowerCase() === name.toLowerCase(),
    );
    return !name || known ? [...names] : [...names, name];
};

/**
 * Create and edit a staff type (spec 0012 AC-24): a name, at least one pay
 * band, and any competencies. Pass the type to edit, or nothing to add one.
 */
export function useStaffTypeController({
    opened,
    onSave,
}: {
    /** The staff type as it was when the form opened. */
    opened?: StaffType;
    onSave: (input: StaffTypeInput) => Promise<SaveResult>;
}) {
    const [formError, setFormError] = React.useState<string | null>(null);
    const activeBands = useQuery(pickersQueries.options("pay-bands"));
    const allTypes = useQuery(staffQueries.allTypes());

    const formik = useFormik<StaffTypeValues>({
        initialValues: {
            name: opened?.name ?? "",
            description: opened?.description ?? "",
            payBandIds: opened?.payBands.map(({ id }) => id) ?? [],
            competencies: opened?.competencies ?? [],
            draft: "",
        },
        validationSchema: Yup.object({
            name: limited(STAFF_LIMITS.typeName, opened?.name).required(
                "Enter a staff type name",
            ),
            description: limited(
                STAFF_LIMITS.typeDescription,
                opened?.description,
            ),
            payBandIds: Yup.array()
                .of(Yup.string().required())
                .min(1, "Link at least one pay band"),
            draft: limited(LIMITS.competency.title, null),
        }),
        onSubmit: async (values, helpers) => {
            setFormError(null);
            const description = values.description.trim();
            const result = await onSave({
                name: values.name.trim(),
                ...(description ? { description } : {}),
                payBandIds: values.payBandIds,
                competencies: withName(values.competencies, values.draft),
            });
            if (typeof result !== "object") return;
            const field = fieldOf(STAFF_TYPE_REFUSALS, result.refused);
            if (field) helpers.setFieldError(field, result.refused);
            else setFormError(result.refused);
        },
    });

    // Linked bands come first, so an archived one is easy to find.
    const linked = opened?.payBands ?? [];
    const bandOptions = [
        ...linked.map(({ id, name, hourlyRate }) => ({
            value: id,
            label:
                typeof hourlyRate === "number"
                    ? `${name} · ${formatMoney(hourlyRate)}/hr`
                    : name,
        })),
        ...(activeBands.data ?? [])
            .filter(({ id }) => !linked.some(band => band.id === id))
            .map(({ id, name }) => ({ value: id, label: name })),
    ];

    const { competencies, draft } = formik.values;
    const chosen = new Set(competencies.map(name => name.toLowerCase()));
    return {
        formik,
        /** A refusal the name field does not own. */
        formError,
        bands: {
            options: bandOptions,
            hint: activeBands.isPending
                ? "Loading pay bands…"
                : activeBands.isLoadingError
                  ? "We could not load the other pay bands. Close this window and try again."
                  : bandOptions.length === 0
                    ? "There are no active pay bands yet. Add one in Finance first."
                    : undefined,
        },
        /** Names your other staff types use. Without them typing still works. */
        suggestions: distinctNames(
            allTypes.data?.items.flatMap(type => type.competencies) ?? [],
        ).filter(name => !chosen.has(name.toLowerCase())),
        addCompetency: () => {
            if (draft.trim().length > LIMITS.competency.title) {
                void formik.setFieldTouched("draft", true);
                return;
            }
            void formik.setValues({
                ...formik.values,
                competencies: withName(competencies, draft),
                draft: "",
            });
        },
        removeCompetency: (name: string) =>
            void formik.setFieldValue(
                "competencies",
                competencies.filter(other => other !== name),
            ),
    };
}
