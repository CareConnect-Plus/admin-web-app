"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useFormik } from "formik";
import * as Yup from "yup";

import { pickersQueries } from "@/features/pickers/api/pickersQueries";
import { staffQueries } from "@/features/staff/api/staffQueries";
import { fieldOf, STAFF_REFUSALS } from "@/features/staff/lib/refusals";
import { STAFF_LIMITS } from "@/features/staff/rules";
import type {
    StaffDetail,
    StaffInput,
    StaffRole,
} from "@/features/staff/types";
import type { SaveResult } from "@/lib/saving";

/** The choice that means no supervisor yet. */
export const NO_SUPERVISOR = "none";

export type StaffFormValues = {
    fullName: string;
    email: string;
    role: string | null;
    staffTypeId: string | null;
    supervisorId: string | null;
    payBandId: string | null;
    startDate: string | null;
};

type Choice = { value: string; label: string };
/** The options, and the saved one by its saved name when it is not listed. */
const withSaved = (
    listed: readonly { id: string; name: string }[] = [],
    savedId?: string | null,
    savedName?: string | null,
): Choice[] => {
    const options = listed.map(({ id, name }) => ({ value: id, label: name }));
    if (savedId && !listed.some(({ id }) => id === savedId))
        options.push({
            value: savedId,
            label: savedName || "No longer available",
        });
    return options;
};

/**
 * Add Staff and Edit Staff (spec 0012 AC-8, AC-9, AC-11). Pass the person to
 * edit, or nothing to add one. The pay bands follow the chosen staff type.
 */
export function useStaffFormController({
    opened,
    onSave,
}: {
    /** The person as they were when the form opened. */
    opened?: StaffDetail;
    onSave: (input: StaffInput) => Promise<SaveResult>;
}) {
    const saved = opened?.staff;
    const [formError, setFormError] = React.useState<string | null>(null);

    const formik = useFormik<StaffFormValues>({
        initialValues: {
            fullName: saved?.fullName ?? "",
            email: saved?.email ?? "",
            role: saved?.role ?? null,
            staffTypeId: saved?.staffTypeId ?? null,
            supervisorId: opened?.supervisorId ?? NO_SUPERVISOR,
            payBandId: saved?.payBandId ?? null,
            startDate: opened?.startDate ?? null,
        },
        validationSchema: Yup.object({
            fullName: Yup.string()
                .trim()
                .required("Enter the staff member’s full name")
                .test(
                    "length",
                    `Use ${STAFF_LIMITS.fullName} characters or fewer`,
                    // A longer name that is already saved may stay.
                    value =>
                        (value ?? "").length <= STAFF_LIMITS.fullName ||
                        value === saved?.fullName?.trim(),
                ),
            email: opened
                ? Yup.string()
                : Yup.string()
                      .trim()
                      .required("Enter an email address")
                      .email("Enter an email address like name@example.com"),
            role: Yup.string().nullable().required("Choose a role"),
            staffTypeId: Yup.string()
                .nullable()
                .required("Choose a staff type"),
            payBandId: Yup.string().nullable().required("Choose a pay band"),
            startDate: Yup.string()
                .nullable()
                .required("Choose the employment start date"),
        }),
        onSubmit: async (values, helpers) => {
            const { role, staffTypeId, payBandId, startDate, supervisorId } =
                values;
            if (!role || !staffTypeId || !payBandId || !startDate) return;
            setFormError(null);
            const result = await onSave({
                fullName: values.fullName.trim(),
                // Email and role go back exactly as they were saved.
                email: saved?.email ?? values.email.trim(),
                role: role as StaffRole,
                staffTypeId,
                payBandId,
                startDate,
                ...(role === "CARER" &&
                supervisorId &&
                supervisorId !== NO_SUPERVISOR
                    ? { supervisorId }
                    : {}),
            });
            if (typeof result !== "object") return;
            const field = fieldOf(STAFF_REFUSALS, result.refused);
            if (field) helpers.setFieldError(field, result.refused);
            else setFormError(result.refused);
        },
    });

    const { staffTypeId, payBandId, role } = formik.values;
    const types = useQuery(pickersQueries.options("staff-types"));
    const activeBands = useQuery(pickersQueries.options("pay-bands"));
    const supervisors = useQuery(pickersQueries.options("supervisors"));
    const type = useQuery({
        ...staffQueries.type(staffTypeId ?? ""),
        enabled: Boolean(staffTypeId),
    });

    const typeKept = staffTypeId !== null && staffTypeId === saved?.staffTypeId;
    // Only a first load can fail here. A failed refresh keeps its data (AC-3).
    const bandsFailed = type.isLoadingError || activeBands.isLoadingError;
    const bandsReady =
        staffTypeId !== null &&
        ((type.data !== undefined && activeBands.data !== undefined) ||
            bandsFailed);
    const bandOptions = bandsReady
        ? withSaved(
              bandsFailed
                  ? []
                  : type.data?.payBands.filter(band =>
                        activeBands.data?.some(({ id }) => id === band.id),
                    ),
              typeKept ? saved?.payBandId : null,
              saved?.payBandName,
          )
        : [];

    // Once the bands of a newly chosen type are known: keep a band that still
    // fits, fill in a single one, and clear the rest.
    const settleBand = React.useEffectEvent(() => {
        if (bandOptions.some(({ value }) => value === payBandId)) return;
        const only =
            bandOptions.length === 1 && !bandsFailed
                ? bandOptions[0].value
                : null;
        if (only !== payBandId) void formik.setFieldValue("payBandId", only);
    });
    const bandKey = bandOptions.map(({ value }) => value).join();
    React.useEffect(() => {
        if (bandsReady) settleBand();
    }, [bandsReady, staffTypeId, bandKey]);

    let bandHint: string | undefined;
    if (!staffTypeId) bandHint = "Choose a staff type first.";
    else if (!bandsReady) bandHint = "Loading pay bands…";
    else if (bandsFailed)
        bandHint =
            "We could not load the pay bands. Close this window and try again.";
    else if (bandOptions.length === 0)
        bandHint =
            "This staff type has no pay band that can be used. Someone who manages staff types must link one.";

    return {
        formik,
        /** A refusal no single field owns. */
        formError,
        showSupervisor: role === "CARER",
        /** Nothing is sent while the bands on screen may be another type's. */
        checkingBands: staffTypeId !== null && !bandsReady,
        types: {
            options: withSaved(
                types.data,
                saved?.staffTypeId,
                saved?.staffTypeName,
            ),
            hint: types.isLoadingError
                ? "We could not load the staff types. Close this window and try again."
                : types.data?.length === 0
                  ? "There are no active staff types yet. Add one first."
                  : undefined,
        },
        bands: { options: bandOptions, hint: bandHint },
        supervisors: {
            options: [
                { value: NO_SUPERVISOR, label: "Not assigned" },
                ...withSaved(
                    // Nobody supervises themselves.
                    supervisors.data?.filter(({ id }) => id !== saved?.id),
                    opened?.supervisorId,
                    opened?.supervisorName,
                ),
            ],
            hint: supervisors.isLoadingError
                ? "We could not load the supervisors. You can assign one later."
                : formik.values.supervisorId === NO_SUPERVISOR
                  ? "You can assign a supervisor later."
                  : undefined,
        },
    };
}
