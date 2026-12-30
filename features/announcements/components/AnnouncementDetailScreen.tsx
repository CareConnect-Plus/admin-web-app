"use client";

import * as React from "react";
import { notFound } from "next/navigation";
import { XIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { PageHeader, type BreadcrumbItem } from "@/components/patterns/page";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
    AnnouncementBadge,
    missing,
} from "@/features/announcements/components/AnnouncementBadge";
import { ComposeAnnouncementSheet } from "@/features/announcements/components/ComposeAnnouncementSheet";
import { DELIVERY_LABELS } from "@/features/announcements/labels";
import {
    cancelAnnouncementStub,
    useAnnouncementsStub,
} from "@/features/announcements/stubs/announcements";
import type { Announcement } from "@/features/announcements/types";
import { PencilIcon } from "@/features/notification-templates/icons";
import { Can } from "@/features/permissions/components/Can";
import { MessagesIcon } from "@/features/shell/icons";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Communications", icon: MessagesIcon },
    { label: "Announcements", href: "/announcements" },
    { label: "Announcement detail" },
];

/**
 * One announcement (spec 0026, Figma node 4604:121948): its message, who it
 * goes to and when. UI only.
 */
export function AnnouncementDetailScreen({ id }: { id: string }) {
    const announcement = useAnnouncementsStub().find(a => a.id === id); // STUB: becomes the announcement detail query
    if (!announcement) notFound();
    return <AnnouncementDetail announcement={announcement} />;
}

/** The moment that matters for its status, and what to call it. */
function sendMoment({ status, sentAt, scheduledFor }: Announcement) {
    return status === "SENT"
        ? { label: "Date sent", at: sentAt }
        : { label: "Scheduled send date", at: scheduledFor };
}

function AnnouncementDetail({ announcement }: { announcement: Announcement }) {
    const { reference, status, createdAt, createdByName } = announcement;
    const [editOpen, setEditOpen] = React.useState(false);
    const [cancelOpen, setCancelOpen] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);
    const moment = sendMoment(announcement);

    return (
        <div className="flex flex-col gap-8">
            {/* This Figma frame draws a 28px bold title, 7px above its text. */}
            <PageHeader
                titleRef={titleRef}
                className="[&_h1]:text-[1.75rem] [&_h1]:leading-[normal] [&_h1]:font-bold [&>div]:items-center [&>div>div:first-child]:gap-1.75 [&>div>div:first-child>div]:gap-2.5 [&>div>div:last-child]:gap-4"
                breadcrumb={BREADCRUMB}
                title={announcement.title}
                titleAddon={<AnnouncementBadge status={status} />}
                description={
                    <span className="block text-base leading-[normal]">
                        {[
                            reference,
                            createdByName && `By ${createdByName}`,
                            formatDateTime(moment.at ?? createdAt),
                        ]
                            .filter(Boolean)
                            .join(" · ")}
                    </span>
                }
                actions={
                    // Sent and cancelled announcements can no longer change.
                    (status === "SCHEDULED" || status === "DRAFT") && (
                        <Can permission="SYSTEM_CONFIGURATION.write">
                            {status === "SCHEDULED" && (
                                <Button
                                    variant="secondary"
                                    size="lg"
                                    className="gap-2 font-semibold"
                                    onClick={() => setCancelOpen(true)}
                                >
                                    <XIcon
                                        data-icon="inline-start"
                                        aria-hidden="true"
                                        className="size-5"
                                    />
                                    Cancel{" "}
                                    <span className="sr-only">
                                        announcement
                                    </span>
                                </Button>
                            )}
                            <Button
                                size="lg"
                                className="gap-2 text-base font-semibold"
                                onClick={() => setEditOpen(true)}
                            >
                                <PencilIcon
                                    data-icon="inline-start"
                                    className="size-6"
                                />
                                Edit
                            </Button>
                        </Can>
                    )
                }
            />

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex min-w-0 flex-col gap-6">
                    <DetailCard title="Announcement information">
                        <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                            <Field label="Announcement ID">{reference}</Field>
                            <Field label={moment.label}>
                                {moment.at
                                    ? formatDateTime(moment.at)
                                    : "Not scheduled"}
                            </Field>
                            <Field label="Status">
                                <AnnouncementBadge status={status} />
                            </Field>
                        </dl>
                    </DetailCard>
                    <DetailCard title="Announcement content">
                        <div className="border-border bg-muted flex flex-col gap-2 rounded-xl border p-4.75 shadow-xs">
                            <h3 className="text-foreground text-base leading-[normal] font-semibold break-words">
                                {announcement.title}
                            </h3>
                            <p className="text-muted-foreground text-base leading-[normal] font-medium break-words whitespace-pre-line">
                                {announcement.body ?? "No message written yet."}
                            </p>
                        </div>
                    </DetailCard>
                </div>
                <div className="flex min-w-0 flex-col gap-6">
                    <DetailCard title="Target Audience & Delivery">
                        <dl className="flex flex-col gap-5">
                            <Field label="Target audience">
                                {announcement.audienceLabel ?? missing}
                            </Field>
                            <Field label="Delivery">
                                {announcement.delivery
                                    ? DELIVERY_LABELS[announcement.delivery]
                                    : missing}
                            </Field>
                        </dl>
                    </DetailCard>
                    <DetailCard title="Message details">
                        <dl className="flex flex-col gap-6">
                            <Field label="Date created">
                                {formatDateTime(createdAt)}
                            </Field>
                            <Field label="Created by">
                                {createdByName ? (
                                    <span className="flex items-center gap-2">
                                        <Avatar
                                            name={createdByName}
                                            size="xs"
                                            decorative
                                        />
                                        {createdByName}
                                    </span>
                                ) : (
                                    missing
                                )}
                            </Field>
                        </dl>
                    </DetailCard>
                </div>
            </div>

            <ComposeAnnouncementSheet
                open={editOpen}
                onOpenChange={setEditOpen}
                announcement={announcement}
                returnFocusTo={titleRef}
            />
            <ConfirmDialog
                open={cancelOpen}
                onOpenChange={setCancelOpen}
                tone="danger"
                title="Cancel This Announcement?"
                description="It will not be sent, and it can no longer be edited. It stays in the log."
                confirmLabel="Cancel Announcement"
                returnFocusTo={titleRef}
                onConfirm={async () => {
                    await cancelAnnouncementStub(announcement.id); // STUB: becomes the cancel announcement mutation
                    notify.success(
                        "Announcement cancelled",
                        "It will not be sent.",
                    );
                }}
            />
        </div>
    );
}

/** A Figma detail card: 8px corners, no shadow, 24px padding with its border. */
function DetailCard({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    const titleId = React.useId();
    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex min-w-0 flex-col gap-5 rounded-md border p-5.75"
        >
            <h2
                id={titleId}
                className="text-foreground text-lg leading-[normal] font-bold"
            >
                {title}
            </h2>
            {children}
        </section>
    );
}

function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <dt className="text-muted-foreground text-sm leading-4.5">
                {label}
            </dt>
            <dd className="text-foreground text-base leading-5.25 font-medium break-words">
                {children}
            </dd>
        </div>
    );
}
