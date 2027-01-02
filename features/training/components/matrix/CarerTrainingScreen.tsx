"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DownloadIcon, SendIcon } from "lucide-react";

import { CheckboxCardGroupField } from "@/components/form/checkbox-card-group-field";
import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { PageHeader } from "@/components/patterns/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NOT_RECORDED } from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { Can } from "@/features/permissions/components/Can";
import {
    askAgain,
    trainingMutations,
    trainingQueries,
} from "@/features/training/api/trainingQueries";
import {
    AuditTrail,
    CARDS_CLASS,
    DETAIL_HEADER,
    DetailCard,
    Details,
    NAME_MISSING,
    PlainBadge,
    TEXTAREA_CLASS,
    trainingBreadcrumb,
} from "@/features/training/components/TrainingBits";
import {
    REMINDER_MAX,
    useReminderController,
} from "@/features/training/hooks/useReminderController";
import {
    canRenew,
    useRenewCourse,
} from "@/features/training/hooks/useRenewCourse";
import {
    complianceBadges,
    percentText,
    TRANSCRIPT_STATUS,
} from "@/features/training/trainingLabels";
import type {
    MatrixDetail,
    MatrixRow,
    ReminderChannel,
    Transcript,
} from "@/features/training/types";
import { downloadCsv, type CsvColumn } from "@/lib/csv";
import { formatDate, humanizeEnum, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { sendOnce } from "@/lib/saving";

const CHANNELS: { value: ReminderChannel; label: string }[] = [
    { value: "EMAIL", label: "Email" },
    { value: "IN_APP", label: "In app" },
];

/** A status this app does not know yet still reads well. */
const styleOf = (status: Transcript["status"]) =>
    TRANSCRIPT_STATUS[status] ?? {
        label: humanizeEnum(status),
        tone: "neutral" as const,
    };

const CSV: CsvColumn<Transcript>[] = [
    { header: "Course", value: row => row.courseName || NOT_RECORDED },
    { header: "Status", value: row => styleOf(row.status).label },
    {
        header: "Completed",
        value: row => row.completedAt && toIsoDate(row.completedAt),
    },
    { header: "Expires", value: row => row.expiresOn },
    { header: "Due", value: row => row.dueOn },
];

/** "30 days overdue", counted in whole Lagos days. */
function overdueBy(dueOn: string) {
    const today = Date.parse(toIsoDate(new Date()));
    const days = Math.max(0, Math.round((today - Date.parse(dueOn)) / 864e5));
    return `${days} ${days === 1 ? "day" : "days"} overdue`;
}

/** The one date that matters for where the carer is with the course. */
function dateLine({ status, completedAt, expiresOn, dueOn }: Transcript) {
    const day = (value: string | null) =>
        value ? formatDate(value) : NOT_RECORDED;
    if (status === "COMPLETED") return `Completed: ${day(completedAt)}`;
    if (status === "EXPIRING") return `Expires: ${day(expiresOn)}`;
    if (status === "EXPIRED") return `Expired: ${day(expiresOn)}`;
    if (status === "OVERDUE" && dueOn)
        return `Due: ${day(dueOn)} • ${overdueBy(dueOn)}`;
    return `Due: ${day(dueOn)}`;
}

/** A carer's training page. An unknown id shows the not found page. */
export function CarerTrainingScreen({ carerId }: { carerId: string }) {
    const query = useQuery(trainingQueries.carer(carerId));
    return (
        <RecordPage query={query} label="this training record">
            {record => <CarerTraining carerId={carerId} record={record} />}
        </RecordPage>
    );
}

/**
 * One carer's training record (spec 0030, Figma nodes 4458:38249, 4458:38366
 * and 4458:38498): compliance, transcripts, audit log, and a reminder while
 * any course is not complete.
 */
function CarerTraining({
    carerId,
    record: { carer, courses, history },
}: {
    carerId: string;
    record: MatrixDetail;
}) {
    const name = carer?.carerName || NAME_MISSING;
    const unfinished = courses.some(({ status }) => status !== "COMPLETED");

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className={DETAIL_HEADER}
                breadcrumb={trainingBreadcrumb(
                    "matrix",
                    "Training matrix detail",
                )}
                title={name}
                titleAddon={
                    carer &&
                    complianceBadges(carer).map(badge => (
                        <Badge key={badge.label} tone={badge.tone} dot>
                            {badge.label}
                        </Badge>
                    ))
                }
                description={
                    carer && (
                        <span className="block text-base leading-[normal]">
                            {`${carer.staffTypeName || NOT_RECORDED} • ${
                                carer.compliancePercent == null
                                    ? "No required courses"
                                    : `Compliance rate: ${percentText(carer.compliancePercent)} • Completed courses: ${carer.completed}/${carer.required}`
                            }`}
                        </span>
                    )
                }
                actions={
                    <Button
                        size="lg"
                        className="text-base font-semibold"
                        onClick={() =>
                            downloadCsv("training-record.csv", CSV, courses)
                        }
                    >
                        <DownloadIcon aria-hidden="true" className="size-6" />
                        Export
                    </Button>
                }
            />

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex min-w-0 flex-col gap-6">
                    {carer && <ComplianceCard carer={carer} />}
                    <DetailCard title="Training transcripts">
                        <Transcripts
                            carerId={carerId}
                            carerName={name}
                            courses={courses}
                        />
                    </DetailCard>
                </div>

                <div className="flex min-w-0 flex-col gap-6">
                    {unfinished && (
                        <Can permission="TRAINING_LMS.write">
                            <ReminderCard carerId={carerId} name={name} />
                        </Can>
                    )}
                    <DetailCard title="Audit log" className="gap-4.25">
                        <AuditTrail history={history} />
                    </DetailCard>
                </div>
            </div>
        </div>
    );
}

/** The server's figures, never counted again here. */
function ComplianceCard({ carer }: { carer: MatrixRow }) {
    const { required, completed, overdue, compliancePercent } = carer;
    return (
        <DetailCard title="Compliance">
            <Details
                columns={3}
                items={[
                    { label: "Required", value: required },
                    { label: "Completed", value: completed },
                    { label: "Overdue", value: overdue },
                ]}
            />
            {compliancePercent == null ? (
                <p className="text-muted-foreground text-sm">
                    No required courses
                </p>
            ) : (
                <div className="flex flex-col gap-2">
                    <div className="text-foreground flex items-center justify-between gap-4 text-sm font-medium">
                        <span>Individual Compliance Breakdown</span>
                        <span className="tabular-nums">
                            {`${percentText(compliancePercent)} (${completed} of ${required} valid)`}
                        </span>
                    </div>
                    <div
                        aria-hidden="true"
                        className="bg-pressed h-3 overflow-hidden rounded-full"
                    >
                        <div
                            className="bg-info h-full rounded-full"
                            style={{ width: `${compliancePercent}%` }}
                        />
                    </div>
                </div>
            )}
        </DetailCard>
    );
}

function Transcripts({
    carerId,
    carerName,
    courses,
}: {
    carerId: string;
    carerName: string;
    courses: readonly Transcript[];
}) {
    const renew = useRenewCourse(carerId);
    // The course the question names. It keeps its words while it closes.
    const [asked, setAsked] = React.useState<{
        courseId: string;
        name: string;
    } | null>(null);
    const [open, setOpen] = React.useState(false);
    const listRef = React.useRef<HTMLUListElement>(null);

    if (courses.length === 0)
        return (
            <p className="text-muted-foreground text-sm">No required courses</p>
        );
    return (
        <>
            <ul
                ref={listRef}
                tabIndex={-1}
                aria-label="Training transcripts"
                className="flex flex-col gap-5 outline-none"
            >
                {courses.map((row, index) => {
                    const { label, tone } = styleOf(row.status);
                    const name = row.courseName || NOT_RECORDED;
                    return (
                        <li
                            key={row.courseId ?? index}
                            className="flex flex-wrap items-start gap-x-6 gap-y-3"
                        >
                            <span className="flex min-w-36 flex-1 flex-col gap-1">
                                <span className="text-foreground text-base leading-[normal] font-medium wrap-break-word">
                                    {name}
                                </span>
                                <span className="text-muted-foreground text-sm leading-[normal]">
                                    {dateLine(row)}
                                </span>
                            </span>
                            <PlainBadge tone={tone}>{label}</PlainBadge>
                            {canRenew(row) && (
                                <Can permission="TRAINING_LMS.write">
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        aria-label={`Start renewal, ${name}`}
                                        onClick={() => {
                                            setAsked({
                                                courseId: row.courseId,
                                                name,
                                            });
                                            setOpen(true);
                                        }}
                                    >
                                        Start renewal
                                    </Button>
                                </Can>
                            )}
                        </li>
                    );
                })}
            </ul>
            <ConfirmDialog
                open={open}
                onOpenChange={setOpen}
                tone="warning"
                title="Start renewal?"
                description={`${carerName}'s last attempt at ${asked?.name ?? ""} will be cleared so they can take it again.`}
                confirmLabel="Start renewal"
                returnFocusTo={listRef}
                // Closes whatever happens: the page then shows the newest record.
                onConfirm={async () => {
                    if (asked)
                        await renew(asked.courseId, carerName, asked.name);
                }}
            />
        </>
    );
}

function ReminderCard({ carerId, name }: { carerId: string; name: string }) {
    const queryClient = useQueryClient();
    const reminding = useMutation(
        trainingMutations.remind(queryClient, carerId),
    );
    const { formik, isLoading } = useReminderController({
        onSend: async input => {
            const result = await sendOnce(
                () => reminding.mutateAsync(input),
                () => askAgain(queryClient, "matrix"),
            );
            if (result === "saved") {
                const ways = input.channels.map(channel =>
                    channel === "EMAIL" ? "by email" : "in the app",
                );
                notify.success(
                    "Reminder sent",
                    `${name} will get it ${ways.join(" and ")}.`,
                );
            }
            return result;
        },
    });

    return (
        <DetailCard
            title="Send compliance reminder"
            description={
                <span className="block leading-[normal] wrap-break-word">
                    {`Send a message to ${name}`}
                </span>
            }
            className="rounded-xl [&_h2+*]:mt-1"
        >
            <Form formik={formik}>
                <CheckboxCardGroupField
                    label="Send by"
                    columns={2}
                    options={CHANNELS}
                    className={`${CARDS_CLASS} [&_[role=group]>label]:p-2.75! [&>label]:sr-only`}
                    field={formik.getFieldProps("channels")}
                    meta={formik.getFieldMeta("channels")}
                    helpers={formik.getFieldHelpers("channels")}
                />
                <TextareaField
                    label="Message"
                    placeholder="Enter custom message for carer...."
                    maxLength={REMINDER_MAX}
                    rows={3}
                    className={`${TEXTAREA_CLASS} **:data-[slot=textarea]:min-h-19.5 **:data-[slot=textarea]:py-3 **:data-[slot=textarea]:leading-[normal]`}
                    field={formik.getFieldProps("message")}
                    meta={formik.getFieldMeta("message")}
                />
                <SubmitButton
                    formik={formik}
                    loading={isLoading}
                    variant="secondary"
                    size="sm"
                    className="self-end px-3 font-semibold"
                >
                    <SendIcon
                        data-icon="inline-start"
                        aria-hidden="true"
                        className="size-5"
                    />
                    Send follow-up
                </SubmitButton>
            </Form>
        </DetailCard>
    );
}
