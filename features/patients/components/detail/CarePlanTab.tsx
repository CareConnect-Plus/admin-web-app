"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { CheckIcon, EyeIcon, PlusIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EditIcon } from "@/features/admins/icons";
import {
    patientsMutations,
    patientsQueries,
} from "@/features/patients/api/patientsQueries";
import { EmptyCard } from "@/features/patients/components/detail/EmptyCard";
import {
    DetailColumns,
    EmptyNote,
    nameOf,
    OUTLINE,
    PatientAction,
    PATIENTS_PATH,
    personOf,
    PersonLine,
    useDialogItem,
} from "@/features/patients/components/PatientBits";
import { Loaded } from "@/features/patients/components/PatientGate";
import { doseText } from "@/features/patients/doses";
import { readCareTasks } from "@/features/patients/labelledLines";
import {
    CARE_NEEDS,
    keyOf,
    MANDATORY_TASKS,
    MOBILITY_SUPPORT,
    OPTIONAL_TASKS,
    PLAN_STATUS,
    planChanges,
    ROUTES,
    taskNames,
    VISIT_DURATION,
    visitFrequencyText,
    WEEKDAYS,
    wordOf,
} from "@/features/patients/patientLabels";
import type {
    CarePlanDetail,
    CarePlanVersion,
    PatientDetail,
    PlanStatus,
} from "@/features/patients/types";
import {
    DetailCard,
    Details,
    type Detail,
} from "@/features/training/components/TrainingBits";
import { formatDateTime, formatDuration } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

const planPath = (patient: PatientDetail) =>
    `${PATIENTS_PATH}/care-plan/${patient.id}`;

const wide = (label: string, value: React.ReactNode): Detail => ({
    label,
    value: value || "Not provided",
    wide: true,
});

/** Care plan: none, a draft, approved, or a new draft over an approved one
 * (Figma nodes 4676:102378, 100450, 100600, 100748, 100914 and 101278). */
export function CarePlanTab({ patient }: { patient: PatientDetail }) {
    const query = useQuery(patientsQueries.carePlans(patient.id));
    return (
        <Loaded query={query} label="the care plan">
            {versions =>
                versions.length > 0 ? (
                    <NewestPlan patient={patient} versions={versions} />
                ) : (
                    <NoPlan patient={patient} />
                )
            }
        </Loaded>
    );
}

/** The API lists versions newest first. */
function NewestPlan({
    patient,
    versions,
}: {
    patient: PatientDetail;
    versions: CarePlanVersion[];
}) {
    const query = useQuery(
        patientsQueries.carePlan(patient.id, versions[0].id),
    );
    return (
        <Loaded query={query} label="the care plan">
            {detail => (
                <Plan patient={patient} versions={versions} detail={detail} />
            )}
        </Loaded>
    );
}

function NoPlan({ patient }: { patient: PatientDetail }) {
    const label = (
        <>
            <PlusIcon aria-hidden="true" className="size-6" />
            Create Care Plan
        </>
    );
    const look = cn(OUTLINE, "gap-2 text-base");
    return (
        <EmptyCard
            title="No care plan has been created"
            text={`Build a plan around ${nameOf(patient)}’s care needs, visit routine and support team. Save a draft first, then review and approve it as Clinical Manager.`}
            action={
                <PatientAction patient={patient}>
                    {patient.careStatus !== "AWAITING_ASSESSMENT" ? (
                        <Link
                            href={planPath(patient)}
                            className={cn(
                                buttonVariants({
                                    variant: "secondary",
                                    size: "lg",
                                }),
                                look,
                            )}
                        >
                            {label}
                        </Link>
                    ) : (
                        <DisabledReason reason="The supervisor's assessment comes first">
                            <Button
                                variant="secondary"
                                size="lg"
                                className={look}
                            >
                                {label}
                            </Button>
                        </DisabledReason>
                    )}
                </PatientAction>
            }
        />
    );
}

/** Care needs, tasks, visit routine and medication, on the tab and in the sheet. */
function PlanCards({
    detail,
    divided,
}: {
    detail: CarePlanDetail;
    divided?: boolean;
}) {
    const { plan, carers, supervisorName } = detail;
    const { routine } = plan;
    const { note, tasks } = readCareTasks(plan.personalCareNote);
    const medications = plan.medications ?? [];
    // The side sheet draws a rule under each title.
    const body = divided ? "border-border border-t pt-5" : undefined;
    return (
        <>
            <DetailCard title={divided ? "Care Needs" : "Care needs"}>
                <div className={body}>
                    <Details
                        columns={2}
                        items={[
                            wide("Care needs summary", plan.needsSummary),
                            wide(
                                "Personal care requirements",
                                (plan.personalCare ?? [])
                                    .map(need => wordOf(CARE_NEEDS, need))
                                    .join(", "),
                            ),
                            wide("Additional notes", note),
                            wide(
                                "Mobility support",
                                MOBILITY_SUPPORT[plan.mobilitySupport],
                            ),
                            wide(
                                "Additional mobility notes",
                                plan.mobilityNotes,
                            ),
                            wide(
                                "Dietary requirements",
                                plan.dietaryRequirements,
                            ),
                        ]}
                    />
                </div>
            </DetailCard>
            <DetailCard title={divided ? "Care Tasks" : "Care tasks"}>
                <div className={body}>
                    <Details
                        columns={2}
                        items={[
                            wide(
                                "Mandatory",
                                taskNames(tasks, MANDATORY_TASKS) || "None",
                            ),
                            wide(
                                "Optional",
                                taskNames(tasks, OPTIONAL_TASKS) || "None",
                            ),
                        ]}
                    />
                </div>
            </DetailCard>
            <DetailCard title={divided ? "Visit Routine" : "Visit routine"}>
                <div className={body}>
                    <Details
                        columns={2}
                        items={[
                            {
                                label: "Visit frequency",
                                value:
                                    visitFrequencyText(routine.frequency) ||
                                    "Not provided",
                            },
                            { label: "Visit days", value: visitDays(routine) },
                            {
                                label: "Visit duration",
                                value: durationText(routine.durationMinutes),
                            },
                            {
                                label: "Visit start time & end time",
                                value:
                                    routine.startTime && routine.endTime
                                        ? `${routine.startTime} – ${routine.endTime}`
                                        : "Not provided",
                            },
                            {
                                label:
                                    carers.length === 1
                                        ? "Assigned carer"
                                        : "Assigned carers",
                                value: (
                                    <span className="flex flex-col gap-2">
                                        {carers.length === 0
                                            ? "Not assigned yet"
                                            : carers.map(carer => (
                                                  <PersonLine
                                                      key={carer.id}
                                                      person={personOf(
                                                          carer.fullName ??
                                                              "Unnamed carer",
                                                      )}
                                                  />
                                              ))}
                                    </span>
                                ),
                            },
                            {
                                label: "Assigned supervisor",
                                value: (
                                    <PersonLine
                                        person={personOf(supervisorName)}
                                    />
                                ),
                            },
                        ]}
                    />
                </div>
            </DetailCard>
            <DetailCard
                title={divided ? "Medication Schedule" : "Medication schedule"}
            >
                <div className={body}>
                    {medications.length === 0 ? (
                        <EmptyNote>No medication on this plan.</EmptyNote>
                    ) : (
                        <ul className="grid gap-5 sm:grid-cols-2">
                            {medications.map((dose, index) => (
                                <li
                                    key={index}
                                    className="border-border flex flex-col gap-2 rounded-xl border p-3.75 leading-[normal]"
                                >
                                    <span className="text-muted-foreground text-sm leading-[normal]">
                                        {[
                                            doseText(
                                                dose.times ?? [],
                                                dose.frequency ?? null,
                                            ),
                                            dose.daysOfWeek
                                                ?.map(day =>
                                                    wordOf(WEEKDAYS, day),
                                                )
                                                .join(", "),
                                        ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </span>
                                    <span className="text-foreground text-base leading-[normal] font-bold">
                                        {dose.name}
                                    </span>
                                    <span className="text-muted-foreground text-sm leading-[normal]">
                                        {[
                                            dose.dosage,
                                            wordOf(ROUTES, dose.route),
                                        ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </span>
                                    {dose.instructions && (
                                        <span className="text-foreground text-sm leading-[normal]">
                                            {dose.instructions}
                                        </span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </DetailCard>
        </>
    );
}

function visitDays({
    frequency,
    days = [],
}: CarePlanDetail["plan"]["routine"]) {
    if (days.length > 0)
        return days.map(day => wordOf(WEEKDAYS, day)).join(", ");
    return visitFrequencyText(frequency) === "Daily"
        ? "Every day"
        : "Not provided";
}

function durationText(minutes: number | undefined) {
    if (!minutes) return "Not provided";
    const key = keyOf(VISIT_DURATION, String(minutes));
    return key ? VISIT_DURATION[key] : formatDuration(minutes);
}

function PlanStatusBadge({ status }: { status: PlanStatus }) {
    const { label, tone } = PLAN_STATUS[status];
    return (
        <Badge tone={tone} className="px-2.5 text-sm font-semibold">
            {label}
        </Badge>
    );
}

function Plan({
    patient,
    versions,
    detail,
}: {
    patient: PatientDetail;
    versions: CarePlanVersion[];
    detail: CarePlanDetail;
}) {
    const [approving, setApproving] = React.useState(false);
    const viewed = useDialogItem<CarePlanVersion>();
    const cardRef = React.useRef<HTMLDivElement>(null);
    const plan = detail.version;
    const older = versions.slice(1);
    const draft = plan.status === "DRAFT";
    const changes = planChanges(detail.changedFields);
    const comparedWith = detail.comparedWithVersion ?? older[0]?.version;
    const queryClient = useQueryClient();
    const approval = useMutation(
        patientsMutations.approveCarePlan(queryClient, patient.id),
    );

    const approve = async () => {
        await approval.mutateAsync(plan.id);
        notify.success(
            "Care plan approved successfully",
            `Version ${plan.version} is approved. Schedule visits using the frequency, duration and assignments recorded.`,
        );
    };

    const editLink = (
        <Link
            href={planPath(patient)}
            className={cn(
                buttonVariants({ variant: "secondary", size: "sm" }),
                "gap-2 font-semibold",
            )}
        >
            <EditIcon className="size-5" />
            {draft ? "Edit" : "Edit care plan"}
        </Link>
    );

    return (
        <>
            <DetailColumns
                main={<PlanCards detail={detail} />}
                side={
                    <>
                        <div
                            ref={cardRef}
                            tabIndex={-1}
                            className="outline-none"
                        >
                            <DetailCard title="Version details">
                                {older.length === 0 && (
                                    <p className="text-muted-foreground text-sm leading-[normal]">
                                        The approved version becomes read-only.
                                        Later edits create a new draft that must
                                        be re-approved before its changes take
                                        effect.
                                    </p>
                                )}
                                <Details
                                    columns={2}
                                    items={[
                                        ...(older[0]
                                            ? [
                                                  wide(
                                                      `Changed from version ${comparedWith}`,
                                                      changes.length > 0 ? (
                                                          <span className="flex flex-col">
                                                              {changes.map(
                                                                  line => (
                                                                      <span
                                                                          key={
                                                                              line
                                                                          }
                                                                      >
                                                                          {line}
                                                                      </span>
                                                                  ),
                                                              )}
                                                          </span>
                                                      ) : (
                                                          "No changes yet"
                                                      ),
                                                  ),
                                              ]
                                            : []),
                                        wide(
                                            "Version status",
                                            <PlanStatusBadge
                                                status={plan.status}
                                            />,
                                        ),
                                        ...(plan.approvedByName
                                            ? [
                                                  wide(
                                                      "Approved by",
                                                      <PersonLine
                                                          person={personOf(
                                                              plan.approvedByName,
                                                          )}
                                                      />,
                                                  ),
                                              ]
                                            : []),
                                        wide(
                                            draft && older.length > 0
                                                ? "Edited version"
                                                : "Current version",
                                            `Version ${plan.version}`,
                                        ),
                                    ]}
                                />
                                <PatientAction patient={patient}>
                                    <div className="flex justify-end gap-5">
                                        {editLink}
                                        {draft && (
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                className={cn(OUTLINE, "gap-2")}
                                                onClick={() =>
                                                    setApproving(true)
                                                }
                                            >
                                                <CheckIcon
                                                    aria-hidden="true"
                                                    className="size-5"
                                                />
                                                Approve
                                            </Button>
                                        )}
                                    </div>
                                </PatientAction>
                            </DetailCard>
                        </div>
                        {older.length > 0 && (
                            <DetailCard title="Version history">
                                <Details
                                    columns={2}
                                    items={versions.map(item =>
                                        wide(
                                            `Version ${item.version} · ${
                                                item.status === "DRAFT"
                                                    ? "Draft"
                                                    : item.status === "ACTIVE"
                                                      ? "Current"
                                                      : "Previous"
                                            }`,
                                            item.approvedAt
                                                ? `Approved ${formatDateTime(item.approvedAt)}`
                                                : `Created ${formatDateTime(item.createdAt)}`,
                                        ),
                                    )}
                                />
                                <div className="flex flex-wrap justify-end gap-3">
                                    {older.map(item => (
                                        <Button
                                            key={item.version}
                                            variant="secondary"
                                            size="sm"
                                            className="gap-2 font-semibold"
                                            onClick={() => viewed.show(item)}
                                        >
                                            <EyeIcon
                                                aria-hidden="true"
                                                className="size-5"
                                            />
                                            {`View version ${item.version}`}
                                        </Button>
                                    ))}
                                </div>
                            </DetailCard>
                        )}
                        <DetailCard title="Care plan details">
                            <Details
                                columns={2}
                                items={[
                                    wide(
                                        "Created",
                                        formatDateTime(plan.createdAt),
                                    ),
                                    wide(
                                        "Created by",
                                        <PersonLine
                                            person={personOf(
                                                plan.createdByName,
                                            )}
                                        />,
                                    ),
                                ]}
                            />
                        </DetailCard>
                    </>
                }
            />
            <ConfirmDialog
                open={approving}
                onOpenChange={setApproving}
                tone="success"
                title="Approve Care Plan?"
                description="By approving, you confirm that this plan accurately reflects the patient’s clinical needs and is ready for care delivery."
                confirmLabel="Approve Care Plan"
                onConfirm={approve}
                returnFocusTo={cardRef}
            />
            <SideSheet
                open={viewed.open}
                onOpenChange={viewed.setOpen}
                title={`Care Plan — Version ${viewed.item?.version ?? ""}`}
                titleClassName="font-bold leading-[normal]"
                description={
                    <span className="text-base leading-[normal]">
                        Version details · Read-only
                    </span>
                }
            >
                {viewed.item && (
                    <PlanVersion patient={patient} planId={viewed.item.id} />
                )}
            </SideSheet>
        </>
    );
}

function PlanVersion({
    patient,
    planId,
}: {
    patient: PatientDetail;
    planId: string;
}) {
    const query = useQuery(patientsQueries.carePlan(patient.id, planId));
    return (
        <Loaded query={query} label="this version">
            {detail => <PlanSheet detail={detail} />}
        </Loaded>
    );
}

function PlanSheet({ detail }: { detail: CarePlanDetail }) {
    const plan = detail.version;
    const isCurrent = plan.status === "ACTIVE";
    const sameHand =
        plan.approvedByName !== null &&
        plan.approvedByName === plan.createdByName;
    return (
        <div className="flex flex-col gap-6">
            <div className="bg-muted rounded-md p-4">
                <Details
                    columns={2}
                    items={[
                        {
                            label: isCurrent ? "Current version" : "Version",
                            value: `Version ${plan.version}`,
                        },
                        {
                            label: "Version status",
                            value: <PlanStatusBadge status={plan.status} />,
                        },
                        {
                            label: "Created",
                            value: formatDateTime(plan.createdAt),
                        },
                        {
                            label: sameHand
                                ? "Created & Approved by"
                                : "Created by",
                            value: (
                                <PersonLine
                                    person={personOf(plan.createdByName)}
                                />
                            ),
                        },
                        ...(plan.approvedByName && !sameHand
                            ? [
                                  {
                                      label: "Approved by",
                                      value: (
                                          <PersonLine
                                              person={personOf(
                                                  plan.approvedByName,
                                              )}
                                          />
                                      ),
                                  },
                              ]
                            : []),
                    ]}
                />
            </div>
            <PlanCards detail={detail} divided />
        </div>
    );
}
