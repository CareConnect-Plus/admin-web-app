"use client";

import * as React from "react";
import { notFound } from "next/navigation";
import { DownloadIcon, SendIcon } from "lucide-react";

import { CheckboxCardGroupField } from "@/components/form/checkbox-card-group-field";
import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import { PageHeader } from "@/components/patterns/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { Can } from "@/features/permissions/components/Can";
import {
    AuditTrail,
    CARDS_CLASS,
    DETAIL_HEADER,
    DetailCard,
    Details,
    PlainBadge,
    TEXTAREA_CLASS,
    trainingBreadcrumb,
} from "@/features/training/components/TrainingBits";
import {
    REMINDER_MAX,
    useReminderController,
} from "@/features/training/hooks/useReminderController";
import { MATRIX_STUB } from "@/features/training/stubs/matrix";
import {
    complianceBadges,
    complianceOf,
    STAFF_TYPES,
    TRANSCRIPT_STATUS,
} from "@/features/training/trainingLabels";
import type {
    AuditEntry,
    MatrixCarer,
    ReminderChannel,
    Transcript,
} from "@/features/training/types";
import { downloadCsv, type CsvColumn } from "@/lib/csv";
import { formatDate, formatPercent, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";
import { useAppSelector } from "@/redux/hook";

const CHANNELS: { value: ReminderChannel; label: string }[] = [
    { value: "EMAIL", label: "Email" },
    { value: "PUSH", label: "In-App push" },
];

const CSV: CsvColumn<Transcript>[] = [
    { header: "Course", value: row => row.course },
    { header: "Status", value: row => TRANSCRIPT_STATUS[row.status].label },
    { header: "Completed", value: row => row.completedOn },
    { header: "Expiry or due date", value: row => row.dueOn },
];

/** "30 days overdue", counted in whole Lagos days. */
function overdueBy(dueOn: string) {
    const today = Date.parse(toIsoDate(new Date()));
    const days = Math.max(0, Math.round((today - Date.parse(dueOn)) / 864e5));
    return `${days} ${days === 1 ? "day" : "days"} overdue`;
}

/** A carer's training page. An unknown id shows the not found page. */
export function CarerTrainingScreen({ carerId }: { carerId: string }) {
    const carer = MATRIX_STUB.find(item => item.id === carerId); // STUB: becomes the carer training query
    if (!carer) notFound();
    return <CarerTraining carer={carer} />;
}

/**
 * One carer's training record (spec 0030, Figma nodes 4458:38249, 4458:38366
 * and 4458:38498): compliance, transcripts, audit log, and a reminder when
 * something is overdue or expiring. UI only.
 */
function CarerTraining({ carer }: { carer: MatrixCarer }) {
    const user = useAppSelector(selectUser);
    // STUB: the server's audit log after a reminder, kept on this page.
    const [audit, setAudit] = React.useState<AuditEntry[]>(carer.audit);
    const { required, completed, overdue, expiring, rate } =
        complianceOf(carer);
    const compliant = overdue + expiring === 0;
    const percent = formatPercent(rate, Number.isInteger(rate * 100) ? 0 : 1);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className={DETAIL_HEADER}
                breadcrumb={trainingBreadcrumb(
                    "matrix",
                    "Training matrix detail",
                )}
                title={carer.fullName}
                titleAddon={complianceBadges(carer).map(badge => (
                    <Badge key={badge.label} tone={badge.tone} dot>
                        {badge.label}
                    </Badge>
                ))}
                description={
                    <span className="block text-base leading-[normal]">
                        {compliant
                            ? `${STAFF_TYPES[carer.staffType]} • Compliance Rate: ${percent} • Completed courses: ${completed}/${required}`
                            : `${STAFF_TYPES[carer.staffType]} • Individual Compliance Rate: ${percent} (${completed} of ${required} required courses valid)`}
                    </span>
                }
                actions={
                    <Button
                        size="lg"
                        className="text-base font-semibold"
                        onClick={() =>
                            downloadCsv(
                                `training-${carer.id}.csv`,
                                CSV,
                                carer.transcripts,
                            )
                        }
                    >
                        <DownloadIcon aria-hidden="true" className="size-6" />
                        Export
                    </Button>
                }
            />

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex min-w-0 flex-col gap-6">
                    <DetailCard title="Compliance">
                        <Details
                            columns={3}
                            items={[
                                { label: "Required", value: required },
                                { label: "Completed", value: completed },
                                { label: "Overdue", value: overdue },
                            ]}
                        />
                        <div className="flex flex-col gap-2">
                            <div className="text-foreground flex items-center justify-between gap-4 text-sm font-medium">
                                <span>Individual Compliance Breakdown</span>
                                <span className="tabular-nums">
                                    {`${percent} (${completed} of ${required} valid)`}
                                </span>
                            </div>
                            <div
                                aria-hidden="true"
                                className="bg-pressed h-3 overflow-hidden rounded-full"
                            >
                                <div
                                    className="bg-info h-full rounded-full"
                                    style={{ width: `${rate * 100}%` }}
                                />
                            </div>
                        </div>
                    </DetailCard>

                    <DetailCard title="Training transcripts">
                        <ul className="flex flex-col gap-5">
                            {carer.transcripts.map(row => (
                                <li
                                    key={row.course}
                                    className="flex items-start gap-6"
                                >
                                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                                        <span className="text-foreground text-base leading-[normal] font-medium">
                                            {row.course}
                                        </span>
                                        <span className="text-muted-foreground flex flex-wrap gap-x-2 text-sm leading-[normal]">
                                            {row.status === "OVERDUE" ? (
                                                `Due: ${formatDate(row.dueOn)} • ${overdueBy(row.dueOn)}`
                                            ) : (
                                                <>
                                                    <span>
                                                        {`Completed: ${row.completedOn ? formatDate(row.completedOn) : "–"}`}
                                                    </span>
                                                    <span>
                                                        {`Expiry: ${formatDate(row.dueOn)}`}
                                                    </span>
                                                </>
                                            )}
                                        </span>
                                    </span>
                                    <PlainBadge
                                        tone={
                                            TRANSCRIPT_STATUS[row.status].tone
                                        }
                                    >
                                        {TRANSCRIPT_STATUS[row.status].label}
                                    </PlainBadge>
                                </li>
                            ))}
                        </ul>
                    </DetailCard>
                </div>

                <div className="flex min-w-0 flex-col gap-6">
                    {!compliant && (
                        <Can permission="TRAINING_LMS.write">
                            <ReminderCard
                                carer={carer}
                                onSent={() =>
                                    setAudit(current => [
                                        {
                                            title: "Compliance reminder sent",
                                            by:
                                                user?.fullName ??
                                                "Tenant admin",
                                            at: new Date().toISOString(),
                                        },
                                        ...current,
                                    ])
                                }
                            />
                        </Can>
                    )}
                    <DetailCard title="Audit log" className="gap-4.25">
                        <AuditTrail entries={audit} />
                    </DetailCard>
                </div>
            </div>
        </div>
    );
}

function ReminderCard({
    carer,
    onSent,
}: {
    carer: MatrixCarer;
    onSent: () => void;
}) {
    const { formik, isLoading } = useReminderController({
        onSend: async channels => {
            await new Promise(resolve => setTimeout(resolve, 500)); // STUB: becomes the send reminder mutation
            onSent();
            const ways = CHANNELS.filter(c => channels.includes(c.value)).map(
                c => (c.value === "EMAIL" ? "email" : "in app push"),
            );
            notify.success(
                "Reminder sent",
                `${carer.fullName} will get it by ${ways.join(" and ")}.`,
            );
        },
    });

    return (
        <DetailCard
            title="Send compliance reminder"
            description={
                <span className="block leading-[normal] wrap-break-word">
                    {`Send message to ${carer.email}`}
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
