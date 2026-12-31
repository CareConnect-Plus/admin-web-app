"use client";

import * as React from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import type { FieldHelperProps, FormikProps } from "formik";
import { ClockIcon } from "lucide-react";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
import { Form } from "@/components/form/form";
import { RadioGroupField } from "@/components/form/radio-group-field";
import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyCard } from "@/features/patients/components/detail/EmptyCard";
import {
    AddMoreButton,
    EntryRow,
    FormCard,
    FormFooter,
    PERSON_SELECT,
    personOptions,
} from "@/features/patients/components/form/FormBits";
import {
    FILL_FIRST,
    NO_CHANGES,
} from "@/features/patients/components/FormDialog";
import {
    patientBreadcrumb,
    PatientHeader,
    patientPath,
    useActor,
} from "@/features/patients/components/PatientBits";
import {
    NOTES_MAX,
    TEXT_MAX,
    useCarePlanFormController,
    type CarePlanValues,
} from "@/features/patients/hooks/useCarePlanFormController";
import {
    CARE_NEEDS,
    DAYS_NEEDED,
    DOSE_FREQUENCY,
    MANDATORY_TASKS,
    MOBILITY_SUPPORT,
    OPTIONAL_TASKS,
    optionsOf,
    ROUTES,
    SUGGESTED_TASKS,
    textOptions,
    VISIT_DURATION,
    VISIT_FREQUENCY,
    WEEKDAYS,
} from "@/features/patients/patientLabels";
import {
    changePatientStub,
    MEDICATION_NAMES,
    usePatientsStub,
} from "@/features/patients/stubs/patients";
import { ELIGIBLE_CARERS, SUPERVISORS } from "@/features/patients/stubs/people";
import type {
    CareNeed,
    CarePlan,
    CarePlanInput,
    CareTask,
    Patient,
} from "@/features/patients/types";
import {
    GROUP_CLASS,
    INPUT_CLASS,
    SELECT_CLASS,
    TEXTAREA_CLASS,
} from "@/features/training/components/TrainingBits";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

/** Option rows 50px high with an 18px box, 12px before the label. */
const OPTIONS_CLASS =
    "gap-1 [&>label]:leading-4.5 [&_[role=group]]:gap-0 [&_[role=group]]:pt-0 [&_[role=radiogroup]]:gap-0 [&_[role=group]>label]:h-12.5 [&_[role=radiogroup]>label]:h-12.5 [&_[role=group]>label]:gap-3 [&_[role=radiogroup]>label]:gap-3 [&_[role=checkbox]]:size-4.5 [&_[role=radio]]:size-4.5";
const NOTE_CLASS = cn(TEXTAREA_CLASS, "**:data-[slot=textarea]:min-h-21.75");
const PEOPLE_CLASS = cn(SELECT_CLASS, PERSON_SELECT);

/**
 * Create or edit a care plan (spec 0031, Figma nodes 4676:102427, 102550 and
 * 102725). Editing an approved plan starts a new draft version. UI only.
 */
export function CarePlanFormScreen({ patientId }: { patientId: string }) {
    const patient = usePatientsStub().find(p => p.id === patientId); // STUB: becomes the patient detail query
    if (!patient || patient.status === "INACTIVE") notFound();
    const title = patient.carePlans[0] ? "Edit care plan" : "Create care plan";

    return (
        <div className="flex flex-col gap-8">
            <PatientHeader
                patient={patient}
                breadcrumb={patientBreadcrumb(title, patient)}
            />
            {patient.assessment ? (
                <CarePlanForm patient={patient} title={title} />
            ) : (
                <EmptyCard
                    title="The assessment comes first"
                    text={`${patient.supervisor.name} has not assessed ${patient.firstName} yet. You can create a care plan once the assessment is complete.`}
                    action={
                        <Link
                            href={`${patientPath(patient.id)}?tab=assessment`}
                            className={buttonVariants({
                                variant: "secondary",
                            })}
                        >
                            View assessment
                        </Link>
                    }
                />
            )}
        </div>
    );
}

function CarePlanForm({ patient, title }: { patient: Patient; title: string }) {
    const router = useRouter();
    const actor = useActor();
    const plan: CarePlan | undefined = patient.carePlans[0];
    const back = `${patientPath(patient.id)}?tab=care-plan`;

    const save = async (input: CarePlanInput) => {
        const editsDraft = plan?.status === "DRAFT";
        const version = editsDraft ? plan.version : (plan?.version ?? 0) + 1;
        await changePatientStub(patient.id, p => ({
            ...p,
            carePlans: editsDraft
                ? [{ ...p.carePlans[0], ...input }, ...p.carePlans.slice(1)]
                : [
                      {
                          ...input,
                          version,
                          status: "DRAFT",
                          createdAt: new Date().toISOString(),
                          createdBy: actor,
                          approvedAt: null,
                          approvedBy: null,
                      },
                      ...p.carePlans,
                  ],
        })); // STUB: becomes the save care plan mutation
        notify.success(
            "Care plan saved as draft",
            `Version ${version} is ready for review and approval.`,
        );
        router.push(back);
    };

    const {
        formik,
        filled,
        started,
        chooseNeeds,
        addMedication,
        editMedication,
        clearMedication,
        removeMedication,
    } = useCarePlanFormController({
        plan: plan ?? null,
        supervisor: patient.supervisor,
        onSave: save,
    });
    const { personalCare, frequency, medications, doseId, doseName } =
        formik.values;
    const needsDays = frequency !== null && DAYS_NEEDED[frequency] !== 0;
    const nameRef = React.useRef<HTMLDivElement>(null);
    const focusName = () => nameRef.current?.querySelector("button")?.focus();

    const text = (name: keyof CarePlanValues) => ({
        field: formik.getFieldProps(name),
        meta: formik.getFieldMeta(name),
    });
    const pick = (name: keyof CarePlanValues) => ({
        field: formik.getFieldProps(name),
        meta: formik.getFieldMeta(name),
        helpers: formik.getFieldHelpers(name),
    });
    const many = (name: "personalCare" | "days" | "carers") => ({
        field: formik.getFieldProps(name),
        meta: formik.getFieldMeta(name),
        helpers: formik.getFieldHelpers(name),
    });

    const addButton = (
        <AddMoreButton
            onClick={async () => {
                await addMedication();
                focusName();
            }}
        >
            {doseId ? "Update medication" : "Add another medication"}
        </AddMoreButton>
    );

    return (
        <Form formik={formik} className="gap-6">
            <div className="flex flex-col gap-2">
                <h2 className="text-foreground text-2xl leading-[normal] font-bold">
                    {title}
                </h2>
                <p className="text-muted-foreground text-sm leading-[normal]">
                    Document the clinical needs that guide every care visit.
                </p>
            </div>
            <div className="grid items-start gap-5 xl:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-5">
                    <FormCard title="Care Needs">
                        <TextareaField
                            label="Care Needs Summary"
                            placeholder="Record the reason for care, known needs, and any initial observations"
                            maxLength={NOTES_MAX}
                            className={cn(
                                TEXTAREA_CLASS,
                                "**:data-[slot=textarea]:min-h-35.75",
                            )}
                            {...text("summary")}
                        />
                        <CheckboxGroupField
                            label="Personal Care Requirements"
                            columns={3}
                            options={optionsOf(CARE_NEEDS)}
                            className={OPTIONS_CLASS}
                            {...many("personalCare")}
                            helpers={{
                                ...(formik.getFieldHelpers(
                                    "personalCare",
                                ) as FieldHelperProps<string[]>),
                                setValue: next =>
                                    chooseNeeds(next as CareNeed[]).then(
                                        () => undefined,
                                    ),
                            }}
                        />
                        {personalCare.length > 0 && (
                            <TextareaField
                                label="Additional Note"
                                placeholder="Describe any other personal care support needed"
                                maxLength={NOTES_MAX}
                                rows={3}
                                className={NOTE_CLASS}
                                {...text("personalCareNotes")}
                            />
                        )}
                        <RadioGroupField
                            label="Mobility Support"
                            columns={2}
                            options={optionsOf(MOBILITY_SUPPORT)}
                            className={OPTIONS_CLASS}
                            {...pick("mobility")}
                        />
                        <TextareaField
                            label="Additional Mobility Notes"
                            placeholder="Describe any mobility assistance or equipment needed"
                            maxLength={NOTES_MAX}
                            rows={3}
                            className={NOTE_CLASS}
                            {...text("mobilityNotes")}
                        />
                        <TextareaField
                            label="Dietary Requirements"
                            placeholder="Describe any dietary needs or restrictions"
                            maxLength={NOTES_MAX}
                            rows={3}
                            className={NOTE_CLASS}
                            {...text("dietary")}
                        />
                    </FormCard>
                    <FormCard title="Care Task Checklist">
                        {personalCare.length === 0 ? (
                            <div className="flex min-h-54.5 flex-col items-center justify-center gap-1 text-center leading-[normal]">
                                <span className="text-foreground text-base leading-[normal] font-semibold">
                                    Tasks will appear here
                                </span>
                                <span className="text-muted-foreground max-w-80 text-sm leading-[normal]">
                                    Task checklists will be automatically
                                    suggested based on the selected personal
                                    care needs.
                                </span>
                            </div>
                        ) : (
                            <>
                                <TaskGroup
                                    label="Mandatory"
                                    labels={MANDATORY_TASKS}
                                    formik={formik}
                                />
                                <TaskGroup
                                    label="Optional"
                                    labels={OPTIONAL_TASKS}
                                    formik={formik}
                                />
                            </>
                        )}
                    </FormCard>
                </div>
                <div className="flex min-w-0 flex-col gap-5">
                    <FormCard title="Visit Routine">
                        <SelectField
                            label="Visit Frequency"
                            placeholder="Select visit frequency"
                            options={optionsOf(VISIT_FREQUENCY)}
                            className={SELECT_CLASS}
                            {...pick("frequency")}
                        />
                        {needsDays && (
                            <CheckboxGroupField
                                label="Select Visit Days"
                                columns={4}
                                options={optionsOf(WEEKDAYS)}
                                className={OPTIONS_CLASS}
                                {...many("days")}
                            />
                        )}
                        <SelectField
                            label="Visit Duration"
                            placeholder="Select visit duration"
                            options={optionsOf(VISIT_DURATION)}
                            className={SELECT_CLASS}
                            {...pick("duration")}
                        />
                        <div className="grid grid-cols-2 items-start gap-4">
                            <TextField
                                label="Visit Start Time"
                                placeholder="Enter visit start time"
                                suffix={TIME_ICON}
                                autoComplete="off"
                                maxLength={5}
                                className={GROUP_CLASS}
                                {...text("startTime")}
                            />
                            <TextField
                                label="Visit End Time"
                                placeholder="Enter visit end time"
                                suffix={TIME_ICON}
                                autoComplete="off"
                                maxLength={5}
                                className={GROUP_CLASS}
                                {...text("endTime")}
                            />
                        </div>
                        <SelectField
                            multiple
                            label="Assigned Carer(s)"
                            placeholder="Select eligible carer(s)"
                            hint="Only carers with valid training records for the required competencies will be shown as eligible."
                            options={personOptions(ELIGIBLE_CARERS)} // STUB: becomes the eligible carers query
                            className={PEOPLE_CLASS}
                            {...many("carers")}
                        />
                        <SelectField
                            label="Assigned Supervisor"
                            placeholder="Select a supervisor"
                            options={personOptions(SUPERVISORS)} // STUB: becomes the supervisors query
                            className={PEOPLE_CLASS}
                            {...pick("supervisor")}
                        />
                    </FormCard>
                    <FormCard title="Medication Schedule">
                        {medications.length > 0 && (
                            <ul
                                aria-label="Added medications"
                                className="flex flex-col gap-3"
                            >
                                {medications.map(dose => (
                                    <EntryRow
                                        key={dose.id}
                                        name={dose.name}
                                        detail={`${dose.dosage} · ${DOSE_FREQUENCY[dose.frequency]} · ${ROUTES[dose.route]}`}
                                        onEdit={async () => {
                                            await editMedication(dose);
                                            focusName();
                                        }}
                                        onRemove={() => {
                                            removeMedication(dose.id);
                                            focusName();
                                        }}
                                    />
                                ))}
                            </ul>
                        )}
                        <div ref={nameRef}>
                            <SelectField
                                label="Medication Name"
                                placeholder="Select medication name"
                                options={textOptions([
                                    ...new Set([
                                        ...MEDICATION_NAMES, // STUB: becomes the medication list query
                                        ...medications.map(dose => dose.name),
                                    ]),
                                ])}
                                className={SELECT_CLASS}
                                {...pick("doseName")}
                            />
                        </div>
                        {doseName && (
                            <div className="grid grid-cols-2 items-start gap-x-4 gap-y-6">
                                <TextField
                                    label="Dosage"
                                    placeholder="Enter dosage"
                                    autoComplete="off"
                                    maxLength={TEXT_MAX}
                                    className={INPUT_CLASS}
                                    {...text("doseDosage")}
                                />
                                <SelectField
                                    label="Route"
                                    placeholder="Select administration route"
                                    options={optionsOf(ROUTES)}
                                    className={SELECT_CLASS}
                                    {...pick("doseRoute")}
                                />
                                <SelectField
                                    label="Frequency"
                                    placeholder="Select frequency"
                                    options={optionsOf(DOSE_FREQUENCY)}
                                    className={SELECT_CLASS}
                                    {...pick("doseFrequency")}
                                />
                                <TextField
                                    label="Scheduled Time"
                                    placeholder="Enter scheduled time"
                                    autoComplete="off"
                                    maxLength={5}
                                    className={INPUT_CLASS}
                                    {...text("doseTime")}
                                />
                            </div>
                        )}
                        <TextareaField
                            label="Special Instructions"
                            placeholder="Enter any administration instruction"
                            maxLength={NOTES_MAX}
                            rows={3}
                            className={NOTE_CLASS}
                            {...text("doseInstructions")}
                        />
                        <div className="flex justify-end gap-6">
                            {started && (
                                <Button
                                    variant="link"
                                    className="text-muted-foreground text-xs font-semibold"
                                    onClick={async () => {
                                        await clearMedication();
                                        focusName();
                                    }}
                                >
                                    {doseId ? "Cancel edit" : "Clear"}
                                </Button>
                            )}
                            {started ? (
                                addButton
                            ) : (
                                <DisabledReason reason="Choose a medication first">
                                    {addButton}
                                </DisabledReason>
                            )}
                        </div>
                    </FormCard>
                </div>
            </div>
            <div className="pt-2">
                <FormFooter
                    formik={formik}
                    cancelHref={back}
                    submitLabel="Save Care Plan"
                    blocked={
                        !filled
                            ? FILL_FIRST
                            : plan && !formik.dirty
                              ? NO_CHANGES
                              : null
                    }
                />
            </div>
        </Form>
    );
}

/** One heading of the checklist. Both headings fill the plan's one task list. */
function TaskGroup({
    label,
    labels,
    formik,
}: {
    label: string;
    labels: Partial<Record<CareTask, string>>;
    formik: FormikProps<CarePlanValues>;
}) {
    const { tasks } = formik.values;
    const helpers = formik.getFieldHelpers("tasks") as FieldHelperProps<
        string[]
    >;
    return (
        <CheckboxGroupField
            label={label}
            columns={2}
            options={Object.entries(labels).map(([value, text]) => ({
                value,
                label: text,
            }))}
            className={OPTIONS_CLASS}
            field={formik.getFieldProps("tasks")}
            meta={formik.getFieldMeta("tasks")}
            helpers={{
                ...helpers,
                setValue: next =>
                    helpers.setValue(
                        SUGGESTED_TASKS.filter(task =>
                            (task in labels ? next : tasks).includes(task),
                        ),
                    ),
            }}
        />
    );
}

const TIME_ICON = <ClockIcon aria-hidden="true" className="size-5!" />;
