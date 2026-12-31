"use client";

import * as React from "react";
import { PlusIcon, TrashIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EditIcon } from "@/features/admins/icons";
import { LinkDeviceDialog } from "@/features/clinical/components/biometrics/LinkDeviceDialog";
import type { LinkDeviceInput } from "@/features/clinical/hooks/useLinkDeviceController";
import { DEVICE_TYPES } from "@/features/clinical/stubs/devices";
import {
    HealthRecordDialog,
    type RecordTarget,
} from "@/features/patients/components/detail/HealthRecordDialog";
import { ReviewUpdateSheet } from "@/features/patients/components/detail/ReviewUpdateSheet";
import { ChoicesDialog } from "@/features/patients/components/ChoicesDialog";
import {
    AuthorBadge,
    DetailColumns,
    EmptyNote,
    GreyBox,
    PatientAction,
    PersonLine,
    Provenance,
    RoundButton,
    ToneBadge,
    useActor,
    useDialogItem,
} from "@/features/patients/components/PatientBits";
import type {
    RecordKind,
    RecordValues,
} from "@/features/patients/hooks/useHealthRecordController";
import { conditionRecords } from "@/features/patients/intakeHealth";
import type { ReviewDecision } from "@/features/patients/hooks/useReviewUpdateController";
import {
    COGNITION_LEVEL,
    CONDITIONS,
    MOBILITY_LEVEL,
    NO_CONDITIONS,
    ROUTES,
    severityStyle,
    soleCondition,
} from "@/features/patients/patientLabels";
import { changePatientStub, stubId } from "@/features/patients/stubs/patients";
import type {
    Allergy,
    CognitionLevel,
    HealthProfile,
    HealthStatus,
    MobilityLevel,
    Patient,
    Severity,
} from "@/features/patients/types";
import {
    DetailCard,
    Details,
} from "@/features/training/components/TrainingBits";
import { formatDateTime, formatTime, isTodayInLagos } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

type ListKind = "medication" | "allergy";
type Removal = { kind: ListKind | "diagnosis" | "device"; id: string };

const LIST_KEY = {
    diagnosis: "diagnoses",
    medication: "medications",
    allergy: "allergies",
    device: "devices",
} as const;
const NOUN: Record<RecordKind | "diagnosis", string> = {
    diagnosis: "Diagnosis",
    medication: "Medication",
    allergy: "Allergy",
    mobility: "Mobility status",
    cognition: "Cognitive status",
};

/** The row for a patient's submission. It changes only through the review. */
const SUBMITTED = "submitted";

/** The profile after a dialog is saved, recorded by a clinician now. */
function withRecord(
    health: HealthProfile,
    { kind, id }: RecordTarget,
    values: RecordValues,
): HealthProfile {
    const stamp = {
        author: "CLINICIAN" as const,
        recordedAt: new Date().toISOString(),
    };
    // These two cards show one note, so the reason becomes that note.
    if (kind === "mobility")
        return {
            ...health,
            mobility: {
                level: values.level as MobilityLevel,
                notes: values.reason,
                ...stamp,
            },
        };
    if (kind === "cognition")
        return {
            ...health,
            cognition: {
                level: values.level as CognitionLevel,
                notes: values.reason,
                ...stamp,
            },
        };

    const put = <Item extends { id: string; notes: string }>(
        items: Item[],
        fields: Omit<Item, "id" | "notes">,
    ): Item[] =>
        id
            ? items.map(item =>
                  item.id === id ? { ...item, ...fields } : item,
              )
            : [
                  ...items,
                  {
                      ...fields,
                      id: stubId(kind),
                      notes: values.notes,
                  } as Item,
              ];

    if (kind === "medication") {
        const before = health.medications.find(item => item.id === id);
        return {
            ...health,
            medications: put(health.medications, {
                name: values.name,
                dosage: values.dosage,
                frequency: values.frequency,
                time: before?.time ?? null,
                route: before?.route ?? null,
                ...stamp,
            }),
        };
    }
    return {
        ...health,
        allergies: put(health.allergies, {
            name: values.name,
            reaction: values.reaction,
            severity: values.severity as Severity,
            ...stamp,
        }),
    };
}

/** Health profile (Figma nodes 4676:101434 and 4676:102168). */
export function HealthTab({ patient }: { patient: Patient }) {
    const actor = useActor();
    const { health } = patient;
    const record = useDialogItem<RecordTarget>();
    const removal = useDialogItem<Removal>();
    const conditions = useDialogItem<"add" | "edit">();
    const [linking, setLinking] = React.useState(false);
    const [reviewing, setReviewing] = React.useState(false);
    const topRef = React.useRef<HTMLDivElement>(null);

    const { conflict } = health;
    const conflicted =
        conflict && health.allergies.find(a => a.id === conflict.allergyId);

    // What the patient sent in sits under the record it differs from.
    const allergies: Allergy[] = health.allergies.flatMap(item =>
        item.id === conflict?.allergyId
            ? [
                  item,
                  {
                      id: SUBMITTED,
                      name: item.name,
                      severity: conflict.severity,
                      reaction: conflict.reaction,
                      author: "PATIENT",
                      recordedAt: conflict.at,
                      notes: "",
                  },
              ]
            : [item],
    );

    /** STUB: each caller becomes its own health profile mutation. */
    const change = (next: (current: HealthProfile) => HealthProfile) =>
        changePatientStub(patient.id, p => ({
            ...p,
            health: {
                ...next(p.health),
                updatedAt: new Date().toISOString(),
                updatedBy: actor,
            },
        }));

    const save = async (target: RecordTarget, values: RecordValues) => {
        await change(current => withRecord(current, target, values)); // STUB: becomes the save health record mutation
        notify.success(
            `${NOUN[target.kind]} ${target.id === null ? "added" : "updated"} successfully`,
            "The patient's health profile is up to date.",
        );
    };

    const recorded = health.diagnoses.map(item => item.name);
    const adding = conditions.item !== "edit";
    const saveConditions = async (names: string[]) => {
        const now = new Date().toISOString();
        await change(current => ({
            ...current,
            diagnoses: conditionRecords(
                current,
                adding
                    ? [
                          ...recorded.filter(name => name !== NO_CONDITIONS),
                          ...names,
                      ]
                    : names,
                now,
            ),
        })); // STUB: becomes the save conditions mutation
        notify.success(
            `Conditions ${adding ? "added" : "updated"} successfully`,
            "The patient's health profile is up to date.",
        );
    };

    const remove = async ({ kind, id }: Removal) => {
        const key = LIST_KEY[kind];
        await change(current => ({
            ...current,
            [key]: current[key].filter(item => item.id !== id),
            // Nothing is left to compare once the allergy is gone.
            conflict:
                current.conflict?.allergyId === id ? null : current.conflict,
        })); // STUB: becomes the remove health record mutation
        if (kind === "device") {
            notify.success(
                "Device removed successfully",
                "The biometric device has been successfully unassigned from the patient.",
            );
        } else {
            notify.success(
                `${NOUN[kind]} removed successfully`,
                `The ${kind} has been removed from the patient's current health profile. Its previous record remains available in the update history.`,
            );
        }
    };

    const link = async ({ type, deviceId }: LinkDeviceInput) => {
        await change(current => ({
            ...current,
            devices: [
                ...current.devices.filter(device => device.id !== deviceId),
                {
                    id: deviceId,
                    name: DEVICE_TYPES[type].name,
                    detail: `Device ID: ${deviceId}`,
                    lastSyncedAt: null,
                },
            ],
        })); // STUB: becomes the link device mutation
        notify.success(
            "Device linked successfully",
            `${DEVICE_TYPES[type].name} ${deviceId} is now linked to this patient.`,
        );
    };

    // STUB: the note goes with the decision once the review mutation exists.
    const review = async (decision: ReviewDecision) => {
        await change(current => ({
            ...current,
            conflict: null,
            allergies: current.allergies.map(item =>
                decision === "USE_PATIENT" &&
                conflict &&
                item.id === conflict.allergyId
                    ? {
                          ...item,
                          severity: conflict.severity,
                          reaction: conflict.reaction,
                          author: "CLINICIAN",
                          recordedAt: new Date().toISOString(),
                      }
                    : item,
            ),
        }));
        notify.success(
            "Patient update reviewed",
            decision === "KEEP"
                ? "The clinical information stays in use."
                : "The patient's information is now part of the clinical record.",
        );
    };

    const addButton = (kind: ListKind, label: string) => (
        <AddButton
            patient={patient}
            label={label}
            onClick={() => record.show({ kind, id: null })}
        />
    );
    const rowActions = (
        kind: ListKind | "diagnosis",
        item: { id: string; name: string },
        onEdit: () => void,
    ) => (
        <PatientAction patient={patient}>
            <span className="flex shrink-0 gap-2">
                <RoundButton label={`Edit ${item.name}`} onClick={onEdit}>
                    <EditIcon className="size-4" />
                </RoundButton>
                <RoundButton
                    label={`Remove ${item.name}`}
                    danger
                    onClick={() => removal.show({ kind, id: item.id })}
                >
                    <TrashIcon aria-hidden="true" className="size-4" />
                </RoundButton>
            </span>
        </PatientAction>
    );

    const removing = removal.item?.kind ?? "diagnosis";

    return (
        <div
            ref={topRef}
            tabIndex={-1}
            className="flex flex-col gap-6 outline-none"
        >
            {conflicted && (
                <Alert
                    tone="warning"
                    className="gap-4 rounded-sm py-4 pr-5 pl-5.5 [&>svg]:size-5.5"
                    title={
                        <span className="block pb-1.5 text-base leading-[normal]">
                            1 patient update needs review
                        </span>
                    }
                    action={
                        <PatientAction patient={patient}>
                            <Button
                                variant="secondary"
                                size="sm"
                                className="px-3.5 font-semibold"
                                onClick={() => setReviewing(true)}
                            >
                                Review conflict
                            </Button>
                        </PatientAction>
                    }
                >
                    Allergy severity differs from the clinical record.
                    Clinician-authored information remains in use.
                </Alert>
            )}
            <DetailColumns
                main={
                    <>
                        <HealthCard
                            title="Diagnosed conditions"
                            action={
                                <AddButton
                                    patient={patient}
                                    label="Add diagnosis"
                                    onClick={() => conditions.show("add")}
                                />
                            }
                        >
                            <RecordList
                                items={health.diagnoses}
                                empty="No diagnosis recorded."
                                className="gap-5"
                            >
                                {item => (
                                    <div className="flex flex-col gap-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <span className="flex flex-col gap-4.75">
                                                <RecordName>
                                                    {item.name}
                                                </RecordName>
                                                <Provenance
                                                    author={item.author}
                                                    at={item.recordedAt}
                                                />
                                            </span>
                                            {rowActions("diagnosis", item, () =>
                                                conditions.show("edit"),
                                            )}
                                        </div>
                                        {item.notes && (
                                            <GreyBox label="Notes">
                                                {item.notes}
                                            </GreyBox>
                                        )}
                                    </div>
                                )}
                            </RecordList>
                        </HealthCard>
                        <HealthCard
                            title="Current medications"
                            action={addButton("medication", "Add medication")}
                        >
                            <RecordList
                                items={health.medications}
                                empty="No medication recorded."
                                className="gap-5"
                            >
                                {item => (
                                    <div className="border-border flex items-start justify-between gap-3 rounded-xl border p-3.75">
                                        <span className="text-muted-foreground flex min-w-0 flex-col gap-2 text-sm leading-[normal]">
                                            <AuthorBadge author={item.author} />
                                            <span>
                                                {[item.time, item.frequency]
                                                    .filter(Boolean)
                                                    .join(" · ")}
                                            </span>
                                            <span className="text-foreground text-base leading-[normal] font-bold">
                                                {item.name}
                                            </span>
                                            <span>
                                                {[
                                                    item.dosage,
                                                    item.route &&
                                                        ROUTES[item.route],
                                                ]
                                                    .filter(Boolean)
                                                    .join(" · ")}
                                            </span>
                                            {item.notes && (
                                                <span className="text-foreground whitespace-pre-line">
                                                    {item.notes}
                                                </span>
                                            )}
                                        </span>
                                        {rowActions("medication", item, () =>
                                            record.show({
                                                kind: "medication",
                                                id: item.id,
                                                values: {
                                                    name: item.name,
                                                    dosage: item.dosage,
                                                    frequency: item.frequency,
                                                },
                                            }),
                                        )}
                                    </div>
                                )}
                            </RecordList>
                        </HealthCard>
                        <HealthCard
                            title="Known allergies"
                            action={addButton("allergy", "Add allergy")}
                        >
                            <RecordList
                                items={allergies}
                                empty="No allergy recorded."
                                className="gap-5"
                            >
                                {item => (
                                    <div className="flex items-start justify-between gap-3">
                                        <span className="flex min-w-0 flex-col gap-2">
                                            <span className="flex flex-wrap items-center gap-3">
                                                <span className="text-foreground text-base leading-[normal] font-semibold">
                                                    {item.name}
                                                </span>
                                                <ToneBadge
                                                    style={severityStyle(
                                                        item.severity,
                                                    )}
                                                />
                                            </span>
                                            <span className="text-muted-foreground text-base leading-[normal]">
                                                {`Reported reaction: ${item.reaction}`}
                                            </span>
                                            <Provenance
                                                author={item.author}
                                                at={item.recordedAt}
                                            />
                                            {item.notes && (
                                                <span className="text-foreground text-sm leading-[normal] whitespace-pre-line">
                                                    {item.notes}
                                                </span>
                                            )}
                                        </span>
                                        {item.id !== SUBMITTED &&
                                            rowActions("allergy", item, () =>
                                                record.show({
                                                    kind: "allergy",
                                                    id: item.id,
                                                    values: {
                                                        name: item.name,
                                                        reaction: item.reaction,
                                                        severity:
                                                            item.severity ?? "",
                                                    },
                                                }),
                                            )}
                                    </div>
                                )}
                            </RecordList>
                        </HealthCard>
                        <StatusCard
                            patient={patient}
                            title="Mobility"
                            label="Mobility status"
                            status={health.mobility}
                            styles={MOBILITY_LEVEL}
                            onEdit={() =>
                                record.show({
                                    kind: "mobility",
                                    id: "mobility",
                                    values: {
                                        level: health.mobility?.level ?? "",
                                    },
                                })
                            }
                        />
                        <StatusCard
                            patient={patient}
                            title="Cognition"
                            label="Cognitive status"
                            status={health.cognition}
                            styles={COGNITION_LEVEL}
                            onEdit={() =>
                                record.show({
                                    kind: "cognition",
                                    id: "cognition",
                                    values: {
                                        level: health.cognition?.level ?? "",
                                    },
                                })
                            }
                        />
                    </>
                }
                side={
                    <>
                        <HealthCard
                            title="Biometric devices"
                            action={
                                <AddButton
                                    patient={patient}
                                    label="Link Device"
                                    onClick={() => setLinking(true)}
                                />
                            }
                        >
                            <div className="border-border border-t pt-5">
                                <RecordList
                                    items={health.devices}
                                    empty="No device linked."
                                    className="divide-border divide-y [&>li:not(:first-child)]:pt-4 [&>li:not(:last-child)]:pb-4"
                                >
                                    {device => (
                                        <div className="flex items-start justify-between gap-3">
                                            <span className="text-muted-foreground flex min-w-0 flex-col gap-2 text-sm leading-[normal]">
                                                <span className="text-foreground flex min-h-8 items-center text-base leading-[normal] font-medium">
                                                    {device.name}
                                                </span>
                                                <span>{device.detail}</span>
                                                <span className="text-foreground">
                                                    {syncedText(
                                                        device.lastSyncedAt,
                                                    )}
                                                </span>
                                            </span>
                                            <PatientAction patient={patient}>
                                                <RoundButton
                                                    label={`Remove ${device.name}`}
                                                    danger
                                                    onClick={() =>
                                                        removal.show({
                                                            kind: "device",
                                                            id: device.id,
                                                        })
                                                    }
                                                >
                                                    <TrashIcon
                                                        aria-hidden="true"
                                                        className="size-4"
                                                    />
                                                </RoundButton>
                                            </PatientAction>
                                        </div>
                                    )}
                                </RecordList>
                            </div>
                        </HealthCard>
                        <HealthCard title="Health profile details">
                            <Details
                                columns={2}
                                items={[
                                    {
                                        label: "Last updated",
                                        value: health.updatedAt
                                            ? formatDateTime(health.updatedAt)
                                            : "Not updated yet",
                                        wide: true,
                                    },
                                    ...(health.updatedBy
                                        ? [
                                              {
                                                  label: "Updated by",
                                                  value: (
                                                      <PersonLine
                                                          person={
                                                              health.updatedBy
                                                          }
                                                          withRole
                                                      />
                                                  ),
                                                  wide: true,
                                              },
                                          ]
                                        : []),
                                ]}
                            />
                        </HealthCard>
                    </>
                }
            />

            <HealthRecordDialog
                target={record.item}
                open={record.open}
                onOpenChange={record.setOpen}
                onSave={save}
                returnFocusTo={topRef}
            />
            <ChoicesDialog
                open={conditions.open}
                onOpenChange={conditions.setOpen}
                title={
                    adding ? "Add New Conditions" : "Update Medical Conditions"
                }
                description={
                    adding
                        ? "Enter the patient's diagnosis and any relevant clinical details."
                        : "Select the patient's medical conditions."
                }
                label="Medical conditions"
                labelHidden
                options={
                    adding
                        ? CONDITIONS.filter(
                              name =>
                                  !recorded.includes(name) &&
                                  // "None" cannot join a list that has some.
                                  (name !== NO_CONDITIONS ||
                                      recorded.length === 0),
                          )
                        : [...new Set([...recorded, ...CONDITIONS])]
                }
                initial={adding ? [] : recorded}
                settle={soleCondition}
                needsChange={!adding}
                submitLabel={adding ? "Save Conditions" : "Save Changes"}
                onSave={saveConditions}
                returnFocusTo={topRef}
            />
            <LinkDeviceDialog
                open={linking}
                onOpenChange={setLinking}
                onSave={link}
            />
            <ConfirmDialog
                open={removal.open}
                onOpenChange={removal.setOpen}
                tone="danger"
                title={
                    removing === "device"
                        ? "Remove biometric device?"
                        : `Remove ${removing === "diagnosis" ? "condition" : removing}?`
                }
                description={
                    removing === "device"
                        ? "Are you sure you want to unassign this device from this patient? The device will no longer be available for use during their visits."
                        : `Are you sure you want to remove this ${removing === "diagnosis" ? "medical condition" : removing} from the patient's current health profile? ${removing === "diagnosis" ? "The" : "Its"} previous record will be retained in the update history.`
                }
                confirmLabel="Remove"
                returnFocusTo={topRef}
                onConfirm={async () => {
                    if (removal.item) await remove(removal.item);
                }}
            />
            {conflict && conflicted && (
                <ReviewUpdateSheet
                    patient={patient}
                    allergy={conflicted}
                    conflict={conflict}
                    open={reviewing}
                    onOpenChange={setReviewing}
                    onSave={review}
                    returnFocusTo={topRef}
                />
            )}
        </div>
    );
}

function syncedText(at: string | null) {
    if (!at) return "Not synced yet";
    return isTodayInLagos(at)
        ? `Last synced today, ${formatTime(at)}`
        : `Last synced ${formatDateTime(at)}`;
}

function AddButton({
    patient,
    label,
    onClick,
}: {
    patient: Patient;
    label: string;
    onClick: () => void;
}) {
    return (
        <PatientAction patient={patient}>
            <Button
                variant="secondary"
                size="sm"
                className="gap-2 font-semibold"
                onClick={onClick}
            >
                <PlusIcon aria-hidden="true" className="size-5" />
                {label}
            </Button>
        </PatientAction>
    );
}

/** These frames draw semibold titles, level with a 36px button. */
function HealthCard({
    title,
    action,
    children,
}: {
    title: string;
    action?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <DetailCard
            title={title}
            actions={action}
            className={cn(
                "[&_h2]:font-semibold",
                action && "[&>div:first-child]:items-center",
            )}
        >
            {children}
        </DetailCard>
    );
}

function RecordName({ children }: { children: string }) {
    return (
        <span className="text-foreground text-base leading-[normal] font-medium">
            {children}
        </span>
    );
}

function RecordList<Item extends { id: string }>({
    items,
    empty,
    className,
    children,
}: {
    items: readonly Item[];
    empty: string;
    className?: string;
    children: (item: Item) => React.ReactNode;
}) {
    if (items.length === 0) return <EmptyNote>{empty}</EmptyNote>;
    return (
        <ul className={cn("flex flex-col", className)}>
            {items.map(item => (
                <li key={item.id}>{children(item)}</li>
            ))}
        </ul>
    );
}

function StatusCard<Level extends string>({
    patient,
    title,
    label,
    status,
    styles,
    onEdit,
}: {
    patient: Patient;
    title: string;
    label: string;
    status: HealthStatus<Level> | null;
    styles: Record<Level, React.ComponentProps<typeof ToneBadge>["style"]>;
    onEdit: () => void;
}) {
    return (
        <HealthCard
            title={title}
            action={
                <PatientAction patient={patient}>
                    <Button
                        variant="secondary"
                        size="sm"
                        className="gap-2 font-semibold"
                        aria-label={`Edit ${label.toLowerCase()}`}
                        onClick={onEdit}
                    >
                        <EditIcon className="size-5" />
                        Edit
                    </Button>
                </PatientAction>
            }
        >
            <div className="border-border flex flex-col gap-4 border-t pt-5">
                <div className="flex items-center justify-between gap-3">
                    <span className="text-foreground text-sm leading-[normal] font-medium">
                        {label}
                    </span>
                    {status ? (
                        <ToneBadge style={styles[status.level]} />
                    ) : (
                        <span className="text-muted-foreground text-sm">
                            Not recorded
                        </span>
                    )}
                </div>
                {status && (
                    <>
                        <Provenance
                            author={status.author}
                            at={status.recordedAt}
                        />
                        {status.notes && (
                            <GreyBox label="Notes">{status.notes}</GreyBox>
                        )}
                    </>
                )}
            </div>
        </HealthCard>
    );
}
