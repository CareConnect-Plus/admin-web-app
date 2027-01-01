"use client";

import * as React from "react";
import type { FieldMetaProps } from "formik";
import { ChevronDownIcon, PlusIcon, XIcon } from "lucide-react";

import { FieldShell } from "@/components/form/field-shell";
import { PillsField } from "@/components/form/pills-field";
import { TextareaField } from "@/components/form/textarea-field";
import { visibleError } from "@/components/form/types";
import { Button } from "@/components/ui/button";
import { EditIcon } from "@/features/admins/icons";
import { ChoicesDialog } from "@/features/patients/components/ChoicesDialog";
import { RecordDialog } from "@/features/patients/components/detail/HealthRecordDialog";
import {
    AddMoreButton,
    EntryRow,
    FormCard,
} from "@/features/patients/components/form/FormBits";
import { useDialogItem } from "@/features/patients/components/PatientBits";
import { doseText } from "@/features/patients/doses";
import { doseFields } from "@/features/patients/healthRecords";
import { INTAKE_FORMS } from "@/features/patients/hooks/useHealthRecordController";
import {
    NOTES_MAX,
    type PatientFormik,
} from "@/features/patients/hooks/usePatientFormController";
import { FirstAidIcon } from "@/features/patients/icons";
import { localId } from "@/features/patients/localId";
import {
    CONDITIONS,
    MOBILITY_AIDS,
    optionsOf,
    SEVERITY_LEVEL,
    soleCondition,
} from "@/features/patients/patientLabels";
import type {
    IntakeAllergy,
    IntakeMedication,
    Severity,
} from "@/features/patients/types";
import { TEXTAREA_CLASS } from "@/features/training/components/TrainingBits";
import { cn } from "@/lib/utils";

const YES_NO = optionsOf({ YES: "Yes", NO: "No" });
const FIELD = "gap-1 [&>label]:leading-4.5";

/**
 * The Health Profile card on the Add Patient form (Figma nodes 4676:99561 and
 * 4676:99690): conditions, mobility aids, allergies and medication, each edited
 * in its own dialog.
 */
export function HealthProfileCard({ formik }: { formik: PatientFormik }) {
    const { values } = formik;
    const [choosing, setChoosing] = React.useState(false);
    const [aiding, setAiding] = React.useState(false);
    const allergy = useDialogItem<IntakeAllergy | "new">();
    const medication = useDialogItem<IntakeMedication | "new">();
    // Focus goes to these boxes when the control that had it is gone.
    const allergyRef = React.useRef<HTMLDivElement>(null);
    const medicationRef = React.useRef<HTMLDivElement>(null);

    const pick = (name: "canWalk" | "hasAllergies") => ({
        field: formik.getFieldProps(name),
        meta: formik.getFieldMeta(name) as FieldMetaProps<string | null>,
        helpers: formik.getFieldHelpers(name),
    });
    const put = <Item extends { id: string }>(items: Item[], next: Item) =>
        items.some(item => item.id === next.id)
            ? items.map(item => (item.id === next.id ? next : item))
            : [...items, next];
    const idOf = (item: { id: string } | "new" | null, prefix: string) =>
        item && item !== "new" ? item.id : localId(prefix);

    const addAllergy = (
        <AddMoreButton onClick={() => allergy.show("new")}>
            {values.allergies.length > 0
                ? "Add another allergy"
                : "Add allergy"}
        </AddMoreButton>
    );
    const allergiesMeta = formik.getFieldMeta("allergies");

    return (
        <FormCard title="Health Profile" className="gap-4">
            <ChipPicker
                label="Conditions"
                placeholder="Select conditions"
                values={values.conditions}
                error={visibleError(formik.getFieldMeta("conditions"))}
                onOpen={() => setChoosing(true)}
                onChange={next => void formik.setFieldValue("conditions", next)}
            />
            <PillsField
                label="Is patient able to walk?"
                options={YES_NO}
                boxed
                className={FIELD}
                {...pick("canWalk")}
            >
                {values.canWalk === "NO" && (
                    <ChipPicker
                        soft
                        label="Mobility aid required"
                        placeholder="Select mobility aid"
                        values={values.mobilityAids}
                        error={visibleError(
                            formik.getFieldMeta("mobilityAids"),
                        )}
                        onOpen={() => setAiding(true)}
                        onChange={next =>
                            void formik.setFieldValue("mobilityAids", next)
                        }
                    />
                )}
            </PillsField>
            <PillsField
                label="Any known allergies?"
                options={YES_NO}
                boxed
                className={FIELD}
                {...pick("hasAllergies")}
            >
                {values.hasAllergies === "YES" && (
                    <div
                        ref={allergyRef}
                        tabIndex={-1}
                        className="flex flex-col gap-4 outline-none"
                    >
                        {values.allergies.length > 0 && (
                            <ul
                                aria-label="Allergies"
                                className="flex flex-col gap-4"
                            >
                                {values.allergies.map(item => (
                                    <EntryRow
                                        key={item.id}
                                        name={item.name}
                                        detail={`${item.reaction} · ${SEVERITY_LEVEL[item.severity]} severity`}
                                        onEdit={() => allergy.show(item)}
                                        onRemove={() => {
                                            void formik.setFieldValue(
                                                "allergies",
                                                values.allergies.filter(
                                                    a => a.id !== item.id,
                                                ),
                                            );
                                            allergyRef.current?.focus();
                                        }}
                                    />
                                ))}
                            </ul>
                        )}
                        {addAllergy}
                        {visibleError(allergiesMeta) && (
                            <p className="text-danger text-sm">
                                {allergiesMeta.error}
                            </p>
                        )}
                    </div>
                )}
            </PillsField>
            <div className="flex flex-col gap-2">
                <h3 className="text-foreground text-sm leading-[normal] font-medium">
                    Medication list
                </h3>
                <div
                    ref={medicationRef}
                    tabIndex={-1}
                    className="border-input flex flex-col gap-4 rounded-sm border p-3 outline-none"
                >
                    {values.medications.length > 0 ? (
                        <>
                            <ul
                                aria-label="Medication list"
                                className="flex flex-col gap-4"
                            >
                                {values.medications.map(item => (
                                    <EntryRow
                                        key={item.id}
                                        name={item.name}
                                        detail={`${item.dosage} · ${doseText(item.times, item.frequency)}`}
                                        onEdit={() => medication.show(item)}
                                        onRemove={() => {
                                            void formik.setFieldValue(
                                                "medications",
                                                values.medications.filter(
                                                    m => m.id !== item.id,
                                                ),
                                            );
                                            medicationRef.current?.focus();
                                        }}
                                    />
                                ))}
                            </ul>
                            <AddMoreButton
                                onClick={() => medication.show("new")}
                            >
                                Add another medication
                            </AddMoreButton>
                        </>
                    ) : (
                        <div className="flex flex-col items-center gap-5 pt-1 pb-3">
                            <span className="flex flex-col items-center gap-3">
                                <span className="bg-muted flex size-12 items-center justify-center rounded-full">
                                    <FirstAidIcon className="text-foreground size-6" />
                                </span>
                                <span className="text-foreground max-w-69.25 text-center text-sm leading-[normal]">
                                    List anything the patient takes regularly,
                                    including over-the-counter and supplements.
                                </span>
                            </span>
                            <Button
                                variant="secondary"
                                size="sm"
                                className="gap-2 rounded-full font-semibold"
                                onClick={() => medication.show("new")}
                            >
                                <PlusIcon
                                    aria-hidden="true"
                                    className="size-5"
                                />
                                Add Medication
                            </Button>
                        </div>
                    )}
                </div>
            </div>
            <TextareaField
                label="Relevant medical information (Optional)"
                placeholder="Add any relevant medical information"
                maxLength={NOTES_MAX}
                rows={3}
                className={cn(
                    TEXTAREA_CLASS,
                    "**:data-[slot=textarea]:min-h-20.25",
                )}
                field={formik.getFieldProps("medicalInfo")}
                meta={formik.getFieldMeta("medicalInfo")}
            />

            <ChoicesDialog
                open={choosing}
                onOpenChange={setChoosing}
                title="Medical Conditions"
                description="Select the patient's medical conditions."
                label="Medical conditions"
                labelHidden
                options={[...new Set([...values.conditions, ...CONDITIONS])]}
                initial={values.conditions}
                settle={soleCondition}
                submitLabel="Save Conditions"
                onSave={next => void formik.setFieldValue("conditions", next)}
            />
            <ChoicesDialog
                open={aiding}
                onOpenChange={setAiding}
                title="Mobility Information"
                description="Select the mobility support the patient needs"
                label="What type of mobility support does the patient need?"
                options={MOBILITY_AIDS}
                initial={values.mobilityAids}
                submitLabel="Save Mobility"
                onSave={next => void formik.setFieldValue("mobilityAids", next)}
            />
            <RecordDialog
                open={allergy.open}
                onOpenChange={allergy.setOpen}
                form={INTAKE_FORMS.allergy}
                values={
                    allergy.item && allergy.item !== "new"
                        ? allergy.item
                        : undefined
                }
                returnFocusTo={allergyRef}
                onSave={({ name, reaction, severity, notes }) =>
                    void formik.setFieldValue(
                        "allergies",
                        put(values.allergies, {
                            id: idOf(allergy.item, "allergy"),
                            name,
                            reaction,
                            severity: severity as Severity,
                            notes,
                        }),
                    )
                }
            />
            <RecordDialog
                open={medication.open}
                onOpenChange={medication.setOpen}
                form={INTAKE_FORMS.medication}
                values={
                    medication.item && medication.item !== "new"
                        ? {
                              name: medication.item.name,
                              dosage: medication.item.dosage,
                              frequency: medication.item.frequency,
                              times: medication.item.times.join(", "),
                              days: medication.item.days.join(","),
                          }
                        : undefined
                }
                returnFocusTo={medicationRef}
                onSave={record =>
                    void formik.setFieldValue(
                        "medications",
                        put(values.medications, {
                            id: idOf(medication.item, "medication"),
                            name: record.name,
                            dosage: record.dosage,
                            ...doseFields(record),
                        }),
                    )
                }
            />
        </FormCard>
    );
}

/**
 * Chosen values as chips, each with a remove button, in a box that opens a
 * dialog to choose them. `soft` is the grey row with a pencil.
 */
function ChipPicker({
    label,
    placeholder,
    values,
    error,
    soft = false,
    onOpen,
    onChange,
}: {
    label: string;
    placeholder: string;
    values: string[];
    error?: string;
    soft?: boolean;
    onOpen: () => void;
    onChange: (values: string[]) => void;
}) {
    const openRef = React.useRef<HTMLButtonElement>(null);
    return (
        <FieldShell
            label={label}
            error={error}
            className={cn(
                soft
                    ? "gap-2 py-1 [&>label]:leading-[normal] [&>label]:font-normal"
                    : FIELD,
            )}
        >
            {({ id, "aria-describedby": describedBy }) => (
                <div
                    className={cn(
                        "outline-ring relative flex items-center gap-3 rounded-sm px-3 has-[[data-open-picker]:focus-visible]:outline-2 has-[[data-open-picker]:focus-visible]:outline-offset-2 has-[[data-open-picker]:focus-visible]:outline-solid",
                        soft
                            ? "bg-muted min-h-11 py-2"
                            : "border-input bg-card min-h-11 border py-2",
                        error && "border-danger border",
                    )}
                >
                    {/* Covers the box, under the chips, so a click anywhere opens it. */}
                    <button
                        ref={openRef}
                        id={id}
                        type="button"
                        data-open-picker=""
                        aria-describedby={describedBy}
                        aria-haspopup="dialog"
                        onClick={onOpen}
                        className="absolute inset-0 cursor-pointer rounded-sm outline-none"
                    />
                    {values.length > 0 ? (
                        <ul
                            aria-label={`${label}: chosen`}
                            className="pointer-events-none relative flex min-w-0 flex-1 flex-wrap gap-2"
                        >
                            {values.map(value => (
                                <li
                                    key={value}
                                    className={cn(
                                        "text-foreground flex items-center gap-0.5 pr-0.75 pl-2 text-xs leading-[normal] font-semibold",
                                        soft
                                            ? "border-input bg-card rounded-sm border py-0.5"
                                            : "bg-neutral-tint rounded-[4px] py-0.5",
                                    )}
                                >
                                    {value}
                                    <button
                                        type="button"
                                        aria-label={`Remove ${value}`}
                                        onClick={() => {
                                            onChange(
                                                values.filter(v => v !== value),
                                            );
                                            openRef.current?.focus();
                                        }}
                                        className="focus-ring text-muted-foreground hover:text-foreground pointer-events-auto relative cursor-pointer rounded-full p-0.5 after:absolute after:-inset-1"
                                    >
                                        <XIcon
                                            aria-hidden="true"
                                            className="size-3"
                                        />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <span
                            aria-hidden="true"
                            className="text-placeholder pointer-events-none relative flex-1 text-sm leading-[normal]"
                        >
                            {placeholder}
                        </span>
                    )}
                    {soft ? (
                        <span
                            aria-hidden="true"
                            className="bg-card pointer-events-none relative flex size-7 shrink-0 items-center justify-center rounded-full"
                        >
                            <EditIcon className="size-3.5" />
                        </span>
                    ) : (
                        <ChevronDownIcon
                            aria-hidden="true"
                            className="text-muted-foreground pointer-events-none relative size-5 shrink-0"
                        />
                    )}
                </div>
            )}
        </FieldShell>
    );
}
