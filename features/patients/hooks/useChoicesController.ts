"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

/** A dialog that picks one or more options, such as conditions. */
export function useChoicesController({
    initial,
    onSave,
}: {
    initial: string[];
    onSave: (values: string[]) => void | Promise<void>;
}) {
    const formik = useFormik<{ choices: string[] }>({
        initialValues: { choices: initial },
        validationSchema: Yup.object({
            choices: Yup.array().min(1, "Choose at least one"),
        }),
        onSubmit: values => onSave(values.choices),
    });
    return { formik, filled: formik.values.choices.length > 0 };
}
