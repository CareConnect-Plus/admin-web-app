"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { PageHeader } from "@/components/patterns/page";
import { patientsMutations } from "@/features/patients/api/patientsQueries";
import {
    FormCard,
    FormFooter,
    PERSON_SELECT,
    personOptions,
} from "@/features/patients/components/form/FormBits";
import { HealthProfileCard } from "@/features/patients/components/form/HealthProfileCard";
import {
    FILL_FIRST,
    NO_CHANGES,
} from "@/features/patients/components/FormDialog";
import {
    patientBreadcrumb,
    patientPath,
    PATIENTS_PATH,
} from "@/features/patients/components/PatientBits";
import { PatientGate } from "@/features/patients/components/PatientGate";
import {
    ADDRESS_MAX,
    EMAIL_MAX,
    NAME_MAX,
    NOTES_MAX,
    SAVED_NOTES_MAX,
    usePatientFormController,
} from "@/features/patients/hooks/usePatientFormController";
import { usePeopleOptions } from "@/features/patients/hooks/usePeopleOptions";
import {
    GENDERS,
    listText,
    optionsOf,
    RELATIONSHIPS,
    textOptions,
} from "@/features/patients/patientLabels";
import type {
    IntakeHealth,
    PatientDetail,
    PatientInput,
} from "@/features/patients/types";
import {
    DETAIL_HEADER,
    GROUP_CLASS,
    HeaderText,
    INPUT_CLASS,
    SELECT_CLASS,
    TEXTAREA_CLASS,
} from "@/features/training/components/TrainingBits";
import { toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

const DATE_CLASS =
    "gap-1 [&>label]:leading-4.5 **:data-[slot=popover-trigger]:h-12 **:data-[slot=popover-trigger]:rounded-sm **:data-[slot=popover-trigger]:px-3";
/** The Figma gender cards: the label first, an 18px radio last, 50px high. */
const GENDER_CLASS =
    "gap-1 [&>label]:leading-4.5 [&_[role=radiogroup]]:gap-4 [&_[role=radiogroup]>div]:border-border [&_[role=radiogroup]>div:has([data-checked])]:border-primary [&_[role=radiogroup]>div:has([data-checked])]:bg-card [&_[role=radiogroup]_label]:h-12 [&_[role=radiogroup]_label]:flex-row-reverse [&_[role=radiogroup]_label]:items-center [&_[role=radiogroup]_label]:py-0 [&_[role=radio]]:mt-0 [&_[role=radio]]:size-4.5";

/** Edit Patient (Figma node 4676:99817). */
export function EditPatientScreen({ patientId }: { patientId: string }) {
    return (
        <PatientGate patientId={patientId} editing>
            {patient => <PatientFormScreen patient={patient} />}
        </PatientGate>
    );
}

/**
 * Add New Patient (spec 0031, Figma nodes 4676:99510 and 4676:99639), or Edit
 * Patient when `patient` is given. Edit has no health card: after Add, those
 * answers live on the health profile tab.
 */
export function PatientFormScreen({
    patient = null,
}: {
    patient?: PatientDetail | null;
}) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const creating = useMutation(patientsMutations.create(queryClient));
    const updating = useMutation(
        patientsMutations.update(queryClient, patient?.id ?? ""),
    );
    const supervisors = usePeopleOptions(
        "supervisors",
        patient?.supervisorId
            ? [
                  {
                      id: patient.supervisorId,
                      name: patient.supervisorName ?? "Unnamed supervisor",
                  },
              ]
            : [],
    );
    const back = patient ? patientPath(patient.id) : PATIENTS_PATH;

    const save = async (input: PatientInput, health: IntakeHealth) => {
        const name = `${input.firstName} ${input.lastName}`;
        if (patient) {
            await updating.mutateAsync(input);
            notify.success("Patient record updated", `${name} is up to date.`);
            router.push(back);
            return;
        }
        const created = await creating.mutateAsync({ input, health });
        const supervisor =
            supervisors.people.find(({ id }) => id === input.supervisorId)
                ?.name ?? "The supervisor";
        notify.success(
            "Patient added successfully",
            `${name} has been registered. ${supervisor} has been asked to complete the assessment.`,
        );
        if (!created.emailSent)
            notify.warning(
                "Invitation email not sent",
                `We could not email ${input.email} the link to set a password.`,
            );
        if (created.unsaved.length > 0) {
            notify.warning(
                "Some health details were not saved",
                `Add ${listText(created.unsaved)} again on the health profile.`,
            );
            router.push(`${patientPath(created.patient.id)}?tab=health`);
            return;
        }
        router.push(back);
    };
    const { formik, filled } = usePatientFormController({
        patient,
        onSave: save,
    });

    const text = (name: keyof typeof formik.values) => ({
        field: formik.getFieldProps(name),
        meta: formik.getFieldMeta(name),
    });
    const pick = (name: keyof typeof formik.values) => ({
        field: formik.getFieldProps(name),
        meta: formik.getFieldMeta(name),
        helpers: formik.getFieldHelpers(name),
    });

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className={DETAIL_HEADER}
                breadcrumb={patientBreadcrumb(
                    patient ? "Edit patient record" : "Add patient",
                    patient ?? undefined,
                )}
                title={patient ? "Edit Patient" : "Add New Patient"}
                description={
                    <HeaderText>
                        {patient
                            ? "Update the patient's personal information, contact details, and other registration details."
                            : "Create a complete patient profile to begin their care journey."}
                    </HeaderText>
                }
            />
            <Form formik={formik} className="gap-8">
                <div className="grid items-start gap-5 xl:grid-cols-2">
                    <div className="flex min-w-0 flex-col gap-5">
                        <FormCard title="Personal Information">
                            <div className="grid grid-cols-2 items-start gap-4">
                                <TextField
                                    label="First Name"
                                    placeholder="Enter first name"
                                    autoComplete="off"
                                    maxLength={NAME_MAX}
                                    className={INPUT_CLASS}
                                    {...text("firstName")}
                                />
                                <TextField
                                    label="Last Name"
                                    placeholder="Enter last name"
                                    autoComplete="off"
                                    maxLength={NAME_MAX}
                                    className={INPUT_CLASS}
                                    {...text("lastName")}
                                />
                            </div>
                            <DateField
                                label="Date of Birth"
                                placeholder="Enter date of birth"
                                minDate="1900-01-01"
                                maxDate={toIsoDate(new Date())}
                                yearPicker
                                className={DATE_CLASS}
                                {...pick("birthDate")}
                            />
                            <RadioCardField
                                label="Gender"
                                columns={2}
                                bordered
                                options={optionsOf(GENDERS)}
                                className={GENDER_CLASS}
                                {...pick("gender")}
                            />
                        </FormCard>
                        {!patient && <HealthProfileCard formik={formik} />}
                        <FormCard title="Emergency Contact">
                            <TextField
                                label="Contact Name"
                                placeholder="Enter full name"
                                autoComplete="off"
                                maxLength={NAME_MAX * 2}
                                className={INPUT_CLASS}
                                {...text("contactName")}
                            />
                            <SelectField
                                label="Relationship"
                                placeholder="Select relationship"
                                options={textOptions([
                                    ...new Set([
                                        ...RELATIONSHIPS,
                                        ...(formik.initialValues.relationship
                                            ? [
                                                  formik.initialValues
                                                      .relationship,
                                              ]
                                            : []),
                                    ]),
                                ])}
                                className={SELECT_CLASS}
                                {...pick("relationship")}
                            />
                            <TextField
                                label="Phone Number"
                                type="tel"
                                placeholder="000 0000 000"
                                autoComplete="off"
                                maxLength={20}
                                prefix="+234"
                                className={GROUP_CLASS}
                                {...text("contactPhone")}
                            />
                        </FormCard>
                    </div>
                    <div className="flex min-w-0 flex-col gap-5">
                        <FormCard title="Contact & Identity">
                            <TextField
                                label="Email Address"
                                type="email"
                                placeholder="Enter email address"
                                autoComplete="off"
                                maxLength={EMAIL_MAX}
                                disabled={patient !== null}
                                hint={
                                    patient
                                        ? "The patient signs in with this email, so it cannot change."
                                        : undefined
                                }
                                className={INPUT_CLASS}
                                {...text("email")}
                            />
                            <TextField
                                label="Phone Number"
                                type="tel"
                                placeholder="000 0000 000"
                                autoComplete="off"
                                maxLength={20}
                                prefix="+234"
                                className={GROUP_CLASS}
                                {...text("phone")}
                            />
                            <TextField
                                label={patient ? "NIN (Optional)" : "NIN"}
                                hint={
                                    patient?.ninMasked
                                        ? `The saved NIN ends in ${patient.ninMasked.slice(-4)}. Leave this empty to keep it.`
                                        : undefined
                                }
                                inputMode="numeric"
                                placeholder="Enter 11 digits national identity number"
                                autoComplete="off"
                                maxLength={14}
                                className={INPUT_CLASS}
                                {...text("nin")}
                            />
                        </FormCard>
                        <FormCard title="Address Information" className="gap-4">
                            <TextField
                                label="Home Address"
                                placeholder="Enter home address"
                                autoComplete="off"
                                maxLength={ADDRESS_MAX}
                                className={INPUT_CLASS}
                                {...text("address")}
                            />
                        </FormCard>
                        <FormCard title="Care Assignment">
                            <SelectField
                                label="Assigned Supervisor"
                                placeholder="Select a supervisor"
                                hint={supervisors.hint}
                                options={personOptions(supervisors.people)}
                                className={cn(SELECT_CLASS, PERSON_SELECT)}
                                {...pick("supervisorId")}
                            />
                            <TextareaField
                                label="Initial Assessment Notes"
                                placeholder="Record the reason for care, known needs, and any initial observations"
                                maxLength={
                                    patient ? SAVED_NOTES_MAX : NOTES_MAX
                                }
                                className={cn(
                                    TEXTAREA_CLASS,
                                    "**:data-[slot=textarea]:min-h-35.75",
                                )}
                                {...text("notes")}
                            />
                        </FormCard>
                    </div>
                </div>
                <FormFooter
                    formik={formik}
                    cancelHref={back}
                    cancelClassName="min-w-28"
                    submitLabel={patient ? "Save Changes" : "Add Patient"}
                    blocked={
                        !filled
                            ? FILL_FIRST
                            : patient && !formik.dirty
                              ? NO_CHANGES
                              : null
                    }
                />
            </Form>
        </div>
    );
}
