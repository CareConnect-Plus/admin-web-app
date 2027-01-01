"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FieldHelperProps, FormikProps } from "formik";
import { ClockIcon } from "lucide-react";

import { Loaded } from "@/components/patterns/states";
import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
import { Form } from "@/components/form/form";
import { RadioGroupField } from "@/components/form/radio-group-field";
import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import { TextareaField } from "@/components/form/textarea-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button, buttonVariants } from "@/components/ui/button";
import { patientsApi } from "@/features/patients/api/patientsApi";
import {
    patientsKeys,
    patientsMutations,
    patientsQueries,
} from "@/features/patients/api/patientsQueries";
import { ClashDialog } from "@/components/patterns/dialogs";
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
    nameOf,
    patientBreadcrumb,
    PatientHeader,
    patientPath,
} from "@/features/patients/components/PatientBits";
import { PatientGate } from "@/features/patients/components/PatientGate";
import {
    doseText,
    frequencyOptions,
    takesDays,
    takesTimes,
} from "@/features/patients/doses";
import { readFresh, useClash } from "@/hooks/useClash";
import {
    NOTES_MAX,
    TEXT_MAX,
    useCarePlanFormController,
    type CarePlanValues,
} from "@/features/patients/hooks/useCarePlanFormController";
import { usePeopleOptions } from "@/features/patients/hooks/usePeopleOptions";
import {
    CARE_NEEDS,
    DAYS_NEEDED,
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
import { planClash } from "@/features/patients/safety";
import type {
    CarePlanDetail,
    CarePlanInput,
    CarePlanVersion,
    CareTask,
    PatientDetail,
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
 * 102725). Editing an approved plan starts a new draft version.
 */
export function CarePlanFormScreen({ patientId }: { patientId: string }) {
    const queryClient = useQueryClient();
    const [turn, setTurn] = React.useState(0);
    return (
        <PatientGate patientId={patientId} editing>
            {patient =>
                patient.careStatus === "AWAITING_ASSESSMENT" ? (
                    <AssessFirst patient={patient} />
                ) : (
                    <Versions
                        key={turn}
                        patient={patient}
                        onReload={() => {
                            // Dropped, not refreshed: the form must not start
                            // from the old plan while the new one loads.
                            queryClient.removeQueries({
                                queryKey: patientsKeys.part(
                                    patientId,
                                    "care-plans",
                                ),
                            });
                            setTurn(turn + 1);
                        }}
                    />
                )
            }
        </PatientGate>
    );
}

function Page({
    patient,
    title,
    children,
}: {
    patient: PatientDetail;
    title: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-col gap-8">
            <PatientHeader
                patient={patient}
                breadcrumb={patientBreadcrumb(title, patient)}
            />
            {children}
        </div>
    );
}

function AssessFirst({ patient }: { patient: PatientDetail }) {
    return (
        <Page patient={patient} title="Create care plan">
            <EmptyCard
                title="The assessment comes first"
                text={`${patient.supervisorName ?? "The supervisor"} has not assessed ${nameOf(patient)} yet. You can create a care plan once the assessment is complete.`}
                action={
                    <Link
                        href={`${patientPath(patient.id)}?tab=assessment`}
                        className={buttonVariants({ variant: "secondary" })}
                    >
                        View assessment
                    </Link>
                }
            />
        </Page>
    );
}

function Versions({
    patient,
    onReload,
}: {
    patient: PatientDetail;
    onReload: () => void;
}) {
    const query = useQuery(patientsQueries.carePlans(patient.id));
    return (
        <Loaded query={query} label="the care plan">
            {versions => (
                <Newest
                    patient={patient}
                    versions={versions}
                    onReload={onReload}
                />
            )}
        </Loaded>
    );
}

function Newest({
    patient,
    versions,
    onReload,
}: {
    patient: PatientDetail;
    versions: CarePlanVersion[];
    onReload: () => void;
}) {
    // Kept from the start: saving adds a version, and must not swap the form.
    const [newest] = React.useState(versions.at(0));
    const title = newest ? "Edit care plan" : "Create care plan";
    return (
        <Page patient={patient} title={title}>
            {newest ? (
                <EditPlan
                    patient={patient}
                    planId={newest.id}
                    title={title}
                    onReload={onReload}
                />
            ) : (
                <CarePlanForm
                    patient={patient}
                    detail={null}
                    title={title}
                    onReload={onReload}
                />
            )}
        </Page>
    );
}

function EditPlan({
    patient,
    planId,
    title,
    onReload,
}: {
    patient: PatientDetail;
    planId: string;
    title: string;
    onReload: () => void;
}) {
    const query = useQuery(patientsQueries.carePlan(patient.id, planId));
    return (
        <Loaded query={query} label="the care plan">
            {detail => (
                <CarePlanForm
                    patient={patient}
                    detail={detail}
                    title={title}
                    onReload={onReload}
                />
            )}
        </Loaded>
    );
}

function CarePlanForm({
    patient,
    detail: latest,
    title,
    onReload,
}: {
    patient: PatientDetail;
    /** The newest version: a draft to change, or a plan to start the next from. */
    detail: CarePlanDetail | null;
    title: string;
    /** Starts again from the newest version. */
    onReload: () => void;
}) {
    // As it was when the form opened, to compare with before saving.
    const [detail] = React.useState(latest);
    const clash = useClash();
    const router = useRouter();
    const queryClient = useQueryClient();
    const saving = useMutation(
        patientsMutations.saveCarePlan(queryClient, patient.id),
    );
    const plan = detail?.plan ?? null;
    const back = `${patientPath(patient.id)}?tab=care-plan`;

    const save = async (input: CarePlanInput) => {
        const fresh = await readFresh(() =>
            Promise.all([
                patientsApi.detail(patient.id),
                patientsApi.carePlans(patient.id),
            ]),
        );
        if (!fresh) return;
        const [now, versions] = fresh;
        const discharged = now.careStatus === "INACTIVE_CARE";
        const found = discharged
            ? "reload"
            : planClash(detail?.version ?? null, versions);
        const answer =
            found === "none" ? "save" : await clash.ask(found === "ask");
        if (answer === "cancel") return;
        if (answer === "reload") {
            if (discharged) {
                // No form to go back to. Read again on the patient page,
                // because here it would show the not found page first.
                void queryClient.invalidateQueries({
                    queryKey: patientsKeys.patient(patient.id),
                    refetchType: "none",
                });
                router.push(back);
            } else onReload();
            return;
        }
        const { version } = await saving.mutateAsync({
            planId:
                detail?.version.status === "DRAFT" ? detail.version.id : null,
            input,
        });
        notify.success(
            "Care plan saved as draft",
            `Version ${version.version} is ready for review and approval.`,
        );
        router.push(back);
    };

    const carers = usePeopleOptions(
        "carers",
        (detail?.carers ?? []).map(({ id, fullName }) => ({
            id,
            name: fullName ?? "Unnamed carer",
        })),
    );
    const supervisors = usePeopleOptions("supervisors", [
        ...(plan?.routine.supervisorId && detail?.supervisorName
            ? [{ id: plan.routine.supervisorId, name: detail.supervisorName }]
            : []),
        ...(patient.supervisorId &&
        patient.supervisorId !== plan?.routine.supervisorId
            ? [
                  {
                      id: patient.supervisorId,
                      name: patient.supervisorName ?? "Unnamed supervisor",
                  },
              ]
            : []),
    ]);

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
        plan,
        supervisorId: patient.supervisorId,
        onSave: save,
    });
    const { personalCare, frequency, medications, doseId, doseName } =
        formik.values;
    const { doseFrequency, doseRoute } = formik.values;
    const needsDays = frequency !== null && DAYS_NEEDED[frequency] !== 0;
    const nameRef = React.useRef<HTMLDivElement>(null);
    const focusName = () => nameRef.current?.querySelector("input")?.focus();

    const text = (name: keyof CarePlanValues) => ({
        field: formik.getFieldProps(name),
        meta: formik.getFieldMeta(name),
    });
    const pick = (name: keyof CarePlanValues) => ({
        field: formik.getFieldProps(name),
        meta: formik.getFieldMeta(name),
        helpers: formik.getFieldHelpers(name),
    });
    const many = (name: "personalCare" | "days" | "carerIds" | "doseDays") => ({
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
        <>
            <ClashDialog {...clash.dialog} />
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
                                options={textOptions([
                                    ...new Set([
                                        ...Object.values(CARE_NEEDS),
                                        ...personalCare,
                                    ]),
                                ])}
                                className={OPTIONS_CLASS}
                                {...many("personalCare")}
                                helpers={{
                                    ...(formik.getFieldHelpers(
                                        "personalCare",
                                    ) as FieldHelperProps<string[]>),
                                    setValue: next =>
                                        chooseNeeds(next).then(() => undefined),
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
                                placeholder="Select carer(s)"
                                hint={carers.hint}
                                options={personOptions(carers.people)}
                                className={PEOPLE_CLASS}
                                {...many("carerIds")}
                            />
                            <SelectField
                                label="Assigned Supervisor"
                                placeholder="Select a supervisor"
                                hint={supervisors.hint}
                                options={personOptions(supervisors.people)}
                                className={PEOPLE_CLASS}
                                {...pick("supervisorId")}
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
                                            detail={[
                                                dose.dosage,
                                                doseText(
                                                    dose.times,
                                                    dose.frequency,
                                                ),
                                                dose.route,
                                            ]
                                                .filter(Boolean)
                                                .join(" · ")}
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
                                <TextField
                                    label="Medication Name"
                                    placeholder="Enter medication name"
                                    autoComplete="off"
                                    maxLength={TEXT_MAX}
                                    className={INPUT_CLASS}
                                    {...text("doseName")}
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
                                        options={textOptions([
                                            ...new Set([
                                                ...Object.values(ROUTES),
                                                ...(doseRoute
                                                    ? [doseRoute]
                                                    : []),
                                            ]),
                                        ])}
                                        className={SELECT_CLASS}
                                        {...pick("doseRoute")}
                                    />
                                    <SelectField
                                        label="Frequency"
                                        placeholder="Select frequency"
                                        options={textOptions(
                                            frequencyOptions(doseFrequency),
                                        )}
                                        className={SELECT_CLASS}
                                        {...pick("doseFrequency")}
                                    />
                                    {takesTimes(doseFrequency) && (
                                        <TextField
                                            label="Scheduled Time"
                                            placeholder="e.g., 08:00, 20:00"
                                            autoComplete="off"
                                            maxLength={TEXT_MAX}
                                            className={INPUT_CLASS}
                                            {...text("doseTimes")}
                                        />
                                    )}
                                    {takesDays(doseFrequency) && (
                                        <CheckboxGroupField
                                            label="Select Medication Days"
                                            columns={4}
                                            options={optionsOf(WEEKDAYS)}
                                            className={cn(
                                                OPTIONS_CLASS,
                                                "col-span-2",
                                            )}
                                            {...many("doseDays")}
                                        />
                                    )}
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
                                    <DisabledReason reason="Enter a medication name first">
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
        </>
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
