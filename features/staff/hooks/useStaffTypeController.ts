"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

export type StaffTypeValues = {
    name: string;
    description: string;
    payBandIds: string[];
    competencyIds: string[];
};

export type StaffTypeInput = StaffTypeValues;

/** ASSUMED: field limits until the backend confirms them. */
export const STAFF_TYPE_LIMITS = { name: 60, description: 200 } as const;

const EMPTY: StaffTypeValues = {
    name: "",
    description: "",
    payBandIds: [],
    competencyIds: [],
};

/**
 * Create or edit a staff type: name, description, at least one linked pay
 * band and at least one required competency (ASSUMED, spec 0012). Names must
 * be unique among `takenNames`. `onSave` runs the (stubbed) request; reject
 * to keep the dialog open.
 */
export function useStaffTypeController({
    initialValues = EMPTY,
    takenNames,
    onSave,
}: {
    initialValues?: StaffTypeValues;
    /** Other staff types' names, lower case. */
    takenNames: readonly string[];
    onSave: (input: StaffTypeInput) => Promise<void>;
}) {
    const schema = Yup.object({
        name: Yup.string()
            .trim()
            .required("Enter a staff type name")
            .max(
                STAFF_TYPE_LIMITS.name,
                `Use ${STAFF_TYPE_LIMITS.name} characters or fewer`,
            )
            .test(
                "unique",
                "A staff type with this name already exists",
                value =>
                    !value || !takenNames.includes(value.trim().toLowerCase()),
            ),
        description: Yup.string()
            .trim()
            .required("Describe what this staff type does")
            .max(
                STAFF_TYPE_LIMITS.description,
                `Use ${STAFF_TYPE_LIMITS.description} characters or fewer`,
            ),
        payBandIds: Yup.array().min(1, "Link at least one pay band"),
        competencyIds: Yup.array().min(
            1,
            "Choose at least one required competency or certification",
        ),
    });

    const formik = useFormik<StaffTypeValues>({
        initialValues,
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: values =>
            onSave({
                ...values,
                name: values.name.trim(),
                description: values.description.trim(),
            }),
    });

    return { formik, isLoading: formik.isSubmitting };
}
