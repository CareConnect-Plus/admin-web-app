"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    STAFF_ROLES,
    isCareRole,
    needsSupervisor,
    type StaffRole,
} from "@/features/staff/stubs/catalog";

export type StaffFormValues = {
    fullName: string;
    email: string;
    role: string | null;
    staffTypeId: string | null;
    supervisorId: string | null;
    payBandId: string | null;
    startDate: string | null;
};

export type StaffFormInput = {
    fullName: string;
    email: string;
    role: StaffRole;
    staffTypeId: string | null;
    supervisorId: string | null;
    payBandId: string | null;
    startDate: string | null;
};

export const EMPTY_STAFF_FORM: StaffFormValues = {
    fullName: "",
    email: "",
    role: null,
    staffTypeId: null,
    supervisorId: null,
    payBandId: null,
    startDate: null,
};

const isRole = (value: unknown): value is StaffRole =>
    typeof value === "string" && value in STAFF_ROLES;

/** Required only while the chosen role shows the field. */
const whenCare = (message: string) =>
    Yup.string()
        .nullable()
        .when("role", {
            is: (role: string | null) => isCareRole(role as StaffRole),
            then: schema => schema.required(message),
        });

const schema = Yup.object({
    fullName: Yup.string()
        .trim()
        .required("Enter the staff member’s full name")
        .max(120, "Use 120 characters or fewer"),
    email: Yup.string()
        .trim()
        .required("Enter an email address")
        .email("Enter an email address like name@example.com"),
    role: Yup.string().nullable().required("Choose a role"),
    staffTypeId: whenCare("Choose a staff type"),
    payBandId: whenCare("Choose a pay band"),
    startDate: whenCare("Choose the employment start date"),
    supervisorId: Yup.string()
        .nullable()
        .when("role", {
            is: (role: string | null) => needsSupervisor(role as StaffRole),
            then: s => s.required("Assign a supervisor"),
        }),
});

/**
 * Add or edit a staff member: name, email and role, plus staff type, pay band
 * and start date for Supervisor and Carer, plus a supervisor for Carer
 * (ASSUMED until the backend confirms the role rules). Fields a role does not
 * show are cleared on submit. `onSave` runs the (stubbed) request; reject to
 * keep the dialog open.
 */
export function useStaffFormController({
    initialValues = EMPTY_STAFF_FORM,
    onSave,
}: {
    initialValues?: StaffFormValues;
    onSave: (input: StaffFormInput) => Promise<void>;
}) {
    const formik = useFormik<StaffFormValues>({
        initialValues,
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: values => {
            if (!isRole(values.role)) return;
            const care = isCareRole(values.role);
            return onSave({
                fullName: values.fullName.trim(),
                email: values.email.trim().toLowerCase(),
                role: values.role,
                staffTypeId: care ? values.staffTypeId : null,
                payBandId: care ? values.payBandId : null,
                startDate: care ? values.startDate : null,
                supervisorId: needsSupervisor(values.role)
                    ? values.supervisorId
                    : null,
            });
        },
    });

    const role = isRole(formik.values.role) ? formik.values.role : null;

    return {
        formik,
        isLoading: formik.isSubmitting,
        showCareFields: isCareRole(role),
        showSupervisor: needsSupervisor(role),
    };
}
