"use client";

import * as React from "react";
import Link from "next/link";
import { CheckIcon, EyeIcon, PlusIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EditIcon } from "@/features/admins/icons";
import { EmptyCard } from "@/features/patients/components/detail/EmptyCard";
import {
    DetailColumns,
    EmptyNote,
    OUTLINE,
    PatientAction,
    PATIENTS_PATH,
    PersonLine,
    useActor,
    useDialogItem,
} from "@/features/patients/components/PatientBits";
import {
    CARE_NEEDS,
    DOSE_FREQUENCY,
    MANDATORY_TASKS,
    MOBILITY_SUPPORT,
    OPTIONAL_TASKS,
    PLAN_STATUS,
    planChanges,
    ROUTES,
    taskNames,
    VISIT_DURATION,
    VISIT_FREQUENCY,
    visitDays,
} from "@/features/patients/patientLabels";
import { changePatientStub } from "@/features/patients/stubs/patients";
import type { CarePlan, Patient } from "@/features/patients/types";
import {
    DetailCard,
    Details,
    type Detail,
} from "@/features/training/components/TrainingBits";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

const planPath = (patient: Patient) =>
    `${PATIENTS_PATH}/care-plan/${patient.id}`;

const wide = (label: string, value: React.ReactNode): Detail => ({
    label,
    value: value || "Not provided",
    wide: true,
});

/** Care plan: none, a draft, approved, or a new draft over an approved one
 * (Figma nodes 4676:102378, 100450, 100600, 100748, 100914 and 101278). */
export function CarePlanTab({ patient }: { patient: Patient }) {
    const [plan] = patient.carePlans;
    return plan ? (
        <Plan patient={patient} plan={plan} />
    ) : (
        <NoPlan patient={patient} />
    );
}

function NoPlan({ patient }: { patient: Patient }) {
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
            text={`Build a plan around ${patient.firstName}’s care needs, visit routine and support team. Save a draft first, then review and approve it as Clinical Manager.`}
            action={
                <PatientAction patient={patient}>
                    {patient.assessment ? (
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
function PlanCards({ plan, divided }: { plan: CarePlan; divided?: boolean }) {
    // The side sheet draws a rule under each title.
    const body = divided ? "border-border border-t pt-5" : undefined;
    return (
        <>
            <DetailCard title={divided ? "Care Needs" : "Care needs"}>
                <div className={body}>
                    <Details
                        columns={2}
                        items={[
                            wide("Care needs summary", plan.summary),
                            wide(
                                "Personal care requirements",
                                plan.personalCare
                                    .map(need => CARE_NEEDS[need])
                                    .join(", "),
                            ),
                            wide("Additional notes", plan.personalCareNotes),
                            wide(
                                "Mobility support",
                                MOBILITY_SUPPORT[plan.mobility],
                            ),
                            wide(
                                "Additional mobility notes",
                                plan.mobilityNotes,
                            ),
                            wide("Dietary requirements", plan.dietary),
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
                                taskNames(plan.tasks, MANDATORY_TASKS) ||
                                    "None",
                            ),
                            wide(
                                "Optional",
                                taskNames(plan.tasks, OPTIONAL_TASKS) || "None",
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
                                value: VISIT_FREQUENCY[plan.frequency],
                            },
                            { label: "Visit days", value: visitDays(plan) },
                            {
                                label: "Visit duration",
                                value: VISIT_DURATION[plan.duration],
                            },
                            {
                                label: "Visit start time & end time",
                                value: `${plan.startTime} – ${plan.endTime}`,
                            },
                            {
                                label:
                                    plan.carers.length === 1
                                        ? "Assigned carer"
                                        : "Assigned carers",
                                value: (
                                    <span className="flex flex-col gap-2">
                                        {plan.carers.map(carer => (
                                            <PersonLine
                                                key={carer.name}
                                                person={carer}
                                            />
                                        ))}
                                    </span>
                                ),
                            },
                            {
                                label: "Assigned supervisor",
                                value: <PersonLine person={plan.supervisor} />,
                            },
                        ]}
                    />
                </div>
            </DetailCard>
            <DetailCard
                title={divided ? "Medication Schedule" : "Medication schedule"}
            >
                <div className={body}>
                    {plan.medications.length === 0 ? (
                        <EmptyNote>No medication on this plan.</EmptyNote>
                    ) : (
                        <ul className="grid gap-5 sm:grid-cols-2">
                            {plan.medications.map(dose => (
                                <li
                                    key={dose.id}
                                    className="border-border flex flex-col gap-2 rounded-xl border p-3.75 leading-[normal]"
                                >
                                    <span className="text-muted-foreground text-sm leading-[normal]">
                                        {`${dose.time} · ${DOSE_FREQUENCY[dose.frequency]}`}
                                    </span>
                                    <span className="text-foreground text-base leading-[normal] font-bold">
                                        {dose.name}
                                    </span>
                                    <span className="text-muted-foreground text-sm leading-[normal]">
                                        {`${dose.dosage} · ${ROUTES[dose.route]}`}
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

function PlanStatusBadge({ status }: { status: CarePlan["status"] }) {
    const { label, tone } = PLAN_STATUS[status];
    return (
        <Badge tone={tone} className="px-2.5 text-sm font-semibold">
            {label}
        </Badge>
    );
}

function Plan({ patient, plan }: { patient: Patient; plan: CarePlan }) {
    const actor = useActor();
    const [approving, setApproving] = React.useState(false);
    const viewed = useDialogItem<CarePlan>();
    const cardRef = React.useRef<HTMLDivElement>(null);
    const older = patient.carePlans.slice(1);
    const draft = plan.status === "DRAFT";
    const changes = older[0] ? planChanges(plan, older[0]) : [];
    // The plan in force: the newest approved version.
    const current = patient.carePlans.find(p => p.status === "APPROVED");

    const approve = async () => {
        await changePatientStub(patient.id, p => ({
            ...p,
            status: "CARE_ACTIVE",
            carePlans: p.carePlans.map(item =>
                item.version === plan.version
                    ? {
                          ...item,
                          status: "APPROVED",
                          approvedAt: new Date().toISOString(),
                          approvedBy: actor,
                      }
                    : item,
            ),
        })); // STUB: becomes the approve care plan mutation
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
                main={<PlanCards plan={plan} />}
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
                                                      `Changed from version ${older[0].version}`,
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
                                        ...(plan.approvedBy
                                            ? [
                                                  wide(
                                                      "Approved by",
                                                      <PersonLine
                                                          person={
                                                              plan.approvedBy
                                                          }
                                                          withRole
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
                                    items={patient.carePlans.map(item =>
                                        wide(
                                            `Version ${item.version} · ${
                                                item.status === "DRAFT"
                                                    ? "Draft"
                                                    : item === current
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
                                            person={plan.createdBy}
                                            withRole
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
                    <PlanVersion
                        plan={viewed.item}
                        isCurrent={viewed.item === current}
                    />
                )}
            </SideSheet>
        </>
    );
}

function PlanVersion({
    plan,
    isCurrent,
}: {
    plan: CarePlan;
    isCurrent: boolean;
}) {
    const sameHand = plan.approvedBy?.name === plan.createdBy.name;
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
                                <PersonLine person={plan.createdBy} withRole />
                            ),
                        },
                        ...(plan.approvedBy && !sameHand
                            ? [
                                  {
                                      label: "Approved by",
                                      value: (
                                          <PersonLine
                                              person={plan.approvedBy}
                                              withRole
                                          />
                                      ),
                                  },
                              ]
                            : []),
                    ]}
                />
            </div>
            <PlanCards plan={plan} divided />
        </div>
    );
}
