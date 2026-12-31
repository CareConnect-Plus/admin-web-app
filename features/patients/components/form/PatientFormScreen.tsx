"use client";

import { notFound, useRouter } from "next/navigation";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { PageHeader } from "@/components/patterns/page";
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
    useActor,
} from "@/features/patients/components/PatientBits";
import {
    ADDRESS_MAX,
    EMAIL_MAX,
    NAME_MAX,
    NOTES_MAX,
    usePatientFormController,
} from "@/features/patients/hooks/usePatientFormController";
import { applyIntake } from "@/features/patients/intakeHealth";
import {
    GENDERS,
    optionsOf,
    RELATIONSHIPS,
    textOptions,
} from "@/features/patients/patientLabels";
import {
    changePatientStub,
    createPatientStub,
    usePatientsStub,
} from "@/features/patients/stubs/patients";
import { SUPERVISORS } from "@/features/patients/stubs/people";
import type {
    IntakeHealth,
    Patient,
    PatientInput,
} from "@/features/patients/types";
import { UploadField } from "@/features/training/components/courses/UploadField";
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

const PROOF_FORMATS = ["png", "jpeg", "jpg", "pdf"];

/** What counts as proof of address, above the upload area. */
function AcceptedDocuments() {
    return (
        <div className="border-input text-foreground flex flex-col gap-2 rounded-md border p-2 text-xs leading-[normal]">
            <span className="text-sm leading-[normal] font-medium">
                Accepted Documents
            </span>
            <ul className="list-disc pl-4.5">
                <li>Electricity bill</li>
                <li>Water bill</li>
                <li>Waste management bill</li>
            </ul>
            <span>
                NB: Document must be issued within the last 3 months, your full
                name and residential address should be visible and the document
                must be clear and readable.
            </span>
        </div>
    );
}

/** Edit Patient (Figma node 4676:99817). */
export function EditPatientScreen({ patientId }: { patientId: string }) {
    const patient = usePatientsStub().find(p => p.id === patientId); // STUB: becomes the patient detail query
    // A discharged record is read only, so there is nothing to edit.
    if (!patient || patient.status === "INACTIVE") notFound();
    return <PatientFormScreen patient={patient} />;
}

/**
 * Add New Patient (spec 0031, Figma nodes 4676:99510 and 4676:99639), or Edit
 * Patient when `patient` is given. UI only.
 */
export function PatientFormScreen({
    patient = null,
}: {
    patient?: Patient | null;
}) {
    const router = useRouter();
    const actor = useActor();
    const back = patient ? patientPath(patient.id) : PATIENTS_PATH;

    const save = async (input: PatientInput, health: IntakeHealth) => {
        const name = `${input.firstName} ${input.lastName}`;
        if (patient) {
            await changePatientStub(patient.id, p => ({
                ...p,
                ...input,
                health: applyIntake(
                    p.health,
                    health,
                    actor,
                    new Date().toISOString(),
                ),
            })); // STUB: becomes the edit patient mutation
            notify.success("Patient record updated", `${name} is up to date.`);
        } else {
            await createPatientStub(input, health, actor); // STUB: becomes the register patient mutation
            notify.success(
                "Patient added successfully",
                `${name} has been registered. ${input.supervisor.name} has been asked to complete the assessment.`,
            );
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
                        <HealthProfileCard formik={formik} />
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
                                options={textOptions(RELATIONSHIPS)}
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
                                label="NIN"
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
                            <UploadField
                                label="Proof of Address"
                                formats={PROOF_FORMATS}
                                maxMegabytes={100}
                                area={{
                                    title: "Upload utility bill",
                                    text: "Choose a file from your device in PNG, JPEG or PDF format (max. 100MB).",
                                    above: <AcceptedDocuments />,
                                }}
                                {...pick("proofOfAddress")}
                            />
                        </FormCard>
                        <FormCard title="Care Assignment">
                            <SelectField
                                label="Assigned Supervisor"
                                placeholder="Select a supervisor"
                                options={personOptions(SUPERVISORS)} // STUB: becomes the supervisors query
                                className={cn(SELECT_CLASS, PERSON_SELECT)}
                                {...pick("supervisor")}
                            />
                            <TextareaField
                                label="Initial Assessment Notes"
                                placeholder="Record the reason for care, known needs, and any initial observations"
                                maxLength={NOTES_MAX}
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
