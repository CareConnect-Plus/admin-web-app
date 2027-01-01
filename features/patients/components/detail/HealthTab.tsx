"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlusIcon, TrashIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EditIcon } from "@/features/admins/icons";
import {
    patientsMutations,
    patientsQueries,
} from "@/features/patients/api/patientsQueries";
import {
    HealthRecordDialog,
    type RecordTarget,
} from "@/features/patients/components/detail/HealthRecordDialog";
import { LinkPatientDeviceDialog } from "@/features/patients/components/detail/LinkPatientDeviceDialog";
import { ReviewUpdateSheet } from "@/features/patients/components/detail/ReviewUpdateSheet";
import { ChoicesDialog } from "@/features/patients/components/ChoicesDialog";
import {
    AuthorBadge,
    DetailColumns,
    EmptyNote,
    GreyBox,
    PatientAction,
    personOf,
    PersonLine,
    Provenance,
    RoundButton,
    ToneBadge,
    useDialogItem,
} from "@/features/patients/components/PatientBits";
import { Loaded } from "@/features/patients/components/PatientGate";
import { doseText, readTimes } from "@/features/patients/doses";
import {
    allergyValues,
    compareUpdate,
    lastChange,
    medicationValues,
    statusValues,
    toAllergyInput,
    toMedicationInput,
    toStatusInput,
    type UpdateSide,
} from "@/features/patients/healthRecords";
import type {
    RecordKind,
    RecordValues,
} from "@/features/patients/hooks/useHealthRecordController";
import {
    COGNITION_LEVEL,
    CONDITIONS,
    DEVICE_TYPES,
    MOBILITY_LEVEL,
    NO_CONDITIONS,
    plural,
    ROUTES,
    severityStyle,
    soleCondition,
    styleOf,
    wordOf,
} from "@/features/patients/patientLabels";
import type {
    DeviceInput,
    HealthProfile,
    PatientDetail,
    PatientDevice,
    ReviewInput,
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

const LIST = {
    diagnosis: "conditions",
    medication: "medications",
    allergy: "allergies",
} as const;
const NOUN: Record<RecordKind | "diagnosis", string> = {
    diagnosis: "Diagnosis",
    medication: "Medication",
    allergy: "Allergy",
    mobility: "Mobility status",
    cognition: "Cognitive status",
};

/** Health profile (Figma nodes 4676:101434 and 4676:102168). */
export function HealthTab({ patient }: { patient: PatientDetail }) {
    const health = useQuery(patientsQueries.health(patient.id));
    return (
        <Loaded query={health} label="the health profile">
            {profile => <Profile patient={patient} health={profile} />}
        </Loaded>
    );
}

function Profile({
    patient,
    health,
}: {
    patient: PatientDetail;
    health: HealthProfile;
}) {
    const devices = useQuery(patientsQueries.devices(patient.id));
    const record = useDialogItem<RecordTarget>();
    const removal = useDialogItem<Removal>();
    const conditions = useDialogItem<"add" | "edit">();
    const [linking, setLinking] = React.useState(false);
    const [reviewing, setReviewing] = React.useState(false);
    const topRef = React.useRef<HTMLDivElement>(null);

    const queryClient = useQueryClient();
    const { id } = patient;
    const saveRecord = useMutation(
        patientsMutations.saveHealthRecord(queryClient, id),
    );
    const removeRecord = useMutation(
        patientsMutations.removeHealthRecord(queryClient, id),
    );
    const changeConditions = useMutation(
        patientsMutations.changeConditions(queryClient, id),
    );
    const saveStatus = useMutation(
        patientsMutations.saveHealthStatus(queryClient, id),
    );
    const reviewUpdate = useMutation(
        patientsMutations.reviewUpdate(queryClient, id),
    );
    const linkDevice = useMutation(
        patientsMutations.linkDevice(queryClient, id),
    );
    const unlinkDevice = useMutation(
        patientsMutations.unlinkDevice(queryClient, id),
    );

    const pending = health.pendingUpdates;
    const update = pending.at(0);
    const compared = update && compareUpdate(update, health);
    const changed = lastChange(health);

    const save = async (target: RecordTarget, values: RecordValues) => {
        const { kind, id: recordId } = target;
        if (kind === "medication")
            await saveRecord.mutateAsync({
                list: "medications",
                recordId,
                input: toMedicationInput(
                    values,
                    health.medications.find(item => item.id === recordId),
                ),
            });
        else if (kind === "allergy")
            await saveRecord.mutateAsync({
                list: "allergies",
                recordId,
                input: toAllergyInput(
                    values,
                    health.allergies.find(item => item.id === recordId),
                ),
            });
        else await saveStatus.mutateAsync(toStatusInput(values, health.status));
        notify.success(
            `${NOUN[kind]} ${recordId === null ? "added" : "updated"} successfully`,
            "The patient's health profile is up to date.",
        );
    };
    const editStatus = (kind: "mobility" | "cognition") =>
        record.show({
            kind,
            id: kind,
            values: statusValues(kind, health.status),
            askBoth: !(kind === "mobility"
                ? health.status.cognitionStatus
                : health.status.mobilityStatus),
        });

    const recorded = health.conditions.map(item => item.name);
    // One the patient chose in the app has no id, so it cannot be changed here.
    const editable = health.conditions.flatMap(item =>
        item.id ? [{ id: item.id, name: item.name }] : [],
    );
    const fixed = health.conditions.flatMap(item =>
        item.id ? [] : [item.name],
    );
    const adding = conditions.item !== "edit";
    const saveConditions = async (names: string[]) => {
        await changeConditions.mutateAsync({
            add: names.filter(name => !recorded.includes(name)),
            removeIds: editable
                .filter(({ name }) =>
                    adding ? name === NO_CONDITIONS : !names.includes(name),
                )
                .map(item => item.id),
        });
        notify.success(
            `Conditions ${adding ? "added" : "updated"} successfully`,
            "The patient's health profile is up to date.",
        );
    };

    const remove = async ({ kind, id: recordId }: Removal) => {
        if (kind === "device") {
            await unlinkDevice.mutateAsync(recordId);
            notify.success(
                "Device removed successfully",
                "The biometric device has been successfully unassigned from the patient.",
            );
            return;
        }
        await removeRecord.mutateAsync({ list: LIST[kind], recordId });
        notify.success(
            `${NOUN[kind]} removed successfully`,
            `The ${kind} has been removed from the patient's current health profile. Its previous record remains available in the update history.`,
        );
    };

    const link = async (input: DeviceInput) => {
        await linkDevice.mutateAsync(input);
        notify.success(
            "Device linked successfully",
            `${DEVICE_TYPES[input.deviceType]} ${input.deviceRef} is now linked to this patient.`,
        );
    };

    const review = async (input: ReviewInput) => {
        if (!update) return;
        await reviewUpdate.mutateAsync({ updateId: update.id, input });
        notify.success(
            "Patient update reviewed",
            input.decision === "KEEP_CLINICAL"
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
            {update && (
                <Alert
                    tone="warning"
                    className="gap-4 rounded-sm py-4 pr-5 pl-5.5 [&>svg]:size-5.5"
                    title={
                        <span className="block pb-1.5 text-base leading-[normal]">
                            {`${plural(pending.length, "patient update")} ${pending.length === 1 ? "needs" : "need"} review`}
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
                    {`${update.summary ?? "The patient sent a change to their health profile"}. Clinician-authored information remains in use.`}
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
                                items={health.conditions}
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
                                                    author={item.authoredBy}
                                                    at={item.updatedAt}
                                                />
                                            </span>
                                            {item.id &&
                                                rowActions(
                                                    "diagnosis",
                                                    {
                                                        id: item.id,
                                                        name: item.name,
                                                    },
                                                    () =>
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
                                            <AuthorBadge
                                                author={item.authoredBy}
                                            />
                                            <span>
                                                {doseText(
                                                    readTimes(item.doseTimes),
                                                    item.frequency,
                                                )}
                                            </span>
                                            <span className="text-foreground text-base leading-[normal] font-bold">
                                                {item.name}
                                            </span>
                                            <span>
                                                {[
                                                    item.dosage,
                                                    wordOf(ROUTES, item.route),
                                                ]
                                                    .filter(Boolean)
                                                    .join(" · ")}
                                            </span>
                                            {item.instructions && (
                                                <span className="text-foreground whitespace-pre-line">
                                                    {item.instructions}
                                                </span>
                                            )}
                                        </span>
                                        {rowActions("medication", item, () =>
                                            record.show({
                                                kind: "medication",
                                                id: item.id,
                                                values: medicationValues(item),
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
                                items={health.allergies}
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
                                                {`Reported reaction: ${item.reaction ?? "Not recorded"}`}
                                            </span>
                                            <Provenance
                                                author={item.authoredBy}
                                                at={item.updatedAt}
                                            />
                                            {item.notes && (
                                                <span className="text-foreground text-sm leading-[normal] whitespace-pre-line">
                                                    {item.notes}
                                                </span>
                                            )}
                                        </span>
                                        {rowActions("allergy", item, () =>
                                            record.show({
                                                kind: "allergy",
                                                id: item.id,
                                                values: allergyValues(item),
                                            }),
                                        )}
                                    </div>
                                )}
                            </RecordList>
                            {compared?.proposed.severity && (
                                <Submitted
                                    side={compared.proposed}
                                    at={update?.submittedAt ?? null}
                                />
                            )}
                        </HealthCard>
                        <StatusCard
                            patient={patient}
                            title="Mobility"
                            label="Mobility status"
                            value={health.status.mobilityStatus}
                            styles={MOBILITY_LEVEL}
                            notes={health.status.reason}
                            onEdit={() => editStatus("mobility")}
                        />
                        <StatusCard
                            patient={patient}
                            title="Cognition"
                            label="Cognitive status"
                            value={health.status.cognitionStatus}
                            styles={COGNITION_LEVEL}
                            notes={health.status.reason}
                            onEdit={() => editStatus("cognition")}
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
                                <Loaded query={devices} label="the devices">
                                    {linked => (
                                        <RecordList
                                            items={linked.filter(
                                                device =>
                                                    device.status === "ACTIVE",
                                            )}
                                            empty="No device linked."
                                            className="divide-border divide-y [&>li:not(:first-child)]:pt-4 [&>li:not(:last-child)]:pb-4"
                                        >
                                            {device => (
                                                <div className="flex items-start justify-between gap-3">
                                                    <span className="text-muted-foreground flex min-w-0 flex-col gap-2 text-sm leading-[normal]">
                                                        <span className="text-foreground flex min-h-8 items-center text-base leading-[normal] font-medium">
                                                            {deviceName(device)}
                                                        </span>
                                                        <span>
                                                            {[
                                                                [
                                                                    device.manufacturer,
                                                                    device.model,
                                                                ]
                                                                    .filter(
                                                                        Boolean,
                                                                    )
                                                                    .join(
                                                                        " ",
                                                                    ) ||
                                                                    "Device ID",
                                                                device.deviceRef,
                                                            ]
                                                                .filter(Boolean)
                                                                .join(" · ")}
                                                        </span>
                                                        <span className="text-foreground">
                                                            {syncedText(
                                                                device.lastReadingAt ??
                                                                    device.lastSeenAt,
                                                            )}
                                                        </span>
                                                    </span>
                                                    <PatientAction
                                                        patient={patient}
                                                    >
                                                        <RoundButton
                                                            label={`Remove ${deviceName(device)}`}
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
                                    )}
                                </Loaded>
                            </div>
                        </HealthCard>
                        <HealthCard title="Health profile details">
                            <Details
                                columns={2}
                                items={[
                                    {
                                        label: "Last updated",
                                        value: changed
                                            ? formatDateTime(changed.at)
                                            : "Not updated yet",
                                        wide: true,
                                    },
                                    ...(changed?.actorName
                                        ? [
                                              {
                                                  label: "Updated by",
                                                  value: (
                                                      <PersonLine
                                                          person={personOf(
                                                              changed.actorName,
                                                          )}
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
                        : [
                              ...new Set([
                                  ...editable.map(item => item.name),
                                  ...CONDITIONS,
                              ]),
                          ].filter(name => !fixed.includes(name))
                }
                initial={adding ? [] : editable.map(item => item.name)}
                settle={soleCondition}
                needsChange={!adding}
                submitLabel={adding ? "Save Conditions" : "Save Changes"}
                onSave={saveConditions}
                returnFocusTo={topRef}
            />
            <LinkPatientDeviceDialog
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
            {update && compared && (
                <ReviewUpdateSheet
                    key={update.id}
                    patient={patient}
                    update={update}
                    {...compared}
                    open={reviewing}
                    onOpenChange={setReviewing}
                    onSave={review}
                    returnFocusTo={topRef}
                />
            )}
        </div>
    );
}

const deviceName = (device: PatientDevice) =>
    device.label ?? (wordOf(DEVICE_TYPES, device.deviceType) || "Device");

/** What the patient sent in, under the records. Only the review changes it. */
function Submitted({ side, at }: { side: UpdateSide; at: string | null }) {
    return (
        <div className="flex min-w-0 flex-col gap-2">
            <span className="flex flex-wrap items-center gap-3">
                <span className="text-foreground text-base leading-[normal] font-semibold">
                    {side.name}
                </span>
                <ToneBadge style={severityStyle(side.severity)} />
            </span>
            {side.lines.map(([label, value]) => (
                <span
                    key={label}
                    className="text-muted-foreground text-base leading-[normal]"
                >
                    {`${label}: ${value}`}
                </span>
            ))}
            <Provenance author="PATIENT" at={at} />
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
    patient: PatientDetail;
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

function RecordList<Item extends { id: string | null }>({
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
            {items.map((item, index) => (
                <li key={item.id ?? `row-${index}`}>{children(item)}</li>
            ))}
        </ul>
    );
}

function StatusCard<Level extends string>({
    patient,
    title,
    label,
    value,
    styles,
    notes,
    onEdit,
}: {
    patient: PatientDetail;
    title: string;
    label: string;
    value: string | null;
    styles: Record<Level, React.ComponentProps<typeof ToneBadge>["style"]>;
    notes: string | null;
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
                    {value ? (
                        <ToneBadge style={styleOf(styles, value)} />
                    ) : (
                        <span className="text-muted-foreground text-sm">
                            Not recorded
                        </span>
                    )}
                </div>
                {/* The API keeps one reason for mobility and cognition together. */}
                {value && notes && (
                    <GreyBox label="Reason for the last mobility or cognition update">
                        {notes}
                    </GreyBox>
                )}
            </div>
        </HealthCard>
    );
}
