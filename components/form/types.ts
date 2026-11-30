import type { FieldHelperProps, FieldInputProps, FieldMetaProps } from "formik";

/**
 * What every field component takes. Pass Formik's own getters straight in:
 *
 *   field={formik.getFieldProps("email")}
 *   meta={formik.getFieldMeta("email")}
 *
 * Fields whose value is not a text event (OTP, select, switch, and so on)
 * also take `helpers={formik.getFieldHelpers(name)}`.
 */
export type BaseFieldProps<Value> = {
    field: FieldInputProps<Value>;
    meta: FieldMetaProps<Value>;
    label: string;
    hint?: string;
    required?: boolean;
    className?: string;
};

export type HelperFieldProps<Value> = BaseFieldProps<Value> & {
    helpers: FieldHelperProps<Value>;
};

/**
 * The error to show, or undefined. An error shows once the field is touched.
 * A submit attempt marks every field in `initialValues` touched, so every
 * field must be listed in `initialValues`.
 */
export function visibleError(meta: FieldMetaProps<unknown>) {
    return meta.touched && meta.error ? meta.error : undefined;
}
