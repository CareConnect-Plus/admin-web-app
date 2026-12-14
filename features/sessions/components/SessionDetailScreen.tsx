"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { SearchXIcon, SettingsIcon, XIcon } from "lucide-react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { QueryErrorState, StatePanel } from "@/components/patterns/states";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Can } from "@/features/permissions/components/Can";
import { sessionsQueries } from "@/features/sessions/api/sessionsQueries";
import {
    RelativeTime,
    SessionStatusBadge,
    ThisDeviceBadge,
    displayName,
    orNotRecorded,
} from "@/features/sessions/components/SessionBits";
import {
    SessionTimeoutCard,
    SessionTimeoutReadOnly,
} from "@/features/sessions/components/SessionTimeoutCard";
import { useSessionsPortal } from "@/features/sessions/hooks/useSessionsPortal";
import { useTerminateSession } from "@/features/sessions/hooks/useTerminateSession";
import { sessionEndedReasonLabel } from "@/features/sessions/status";
import type { SessionDetail } from "@/features/sessions/types";
import { useNow } from "@/hooks/useNow";
import { formatDateTime } from "@/lib/format";

/** Terminate and the editable timeout need this (AC-18, spec 0009 AC-9). */
export const SESSIONS_CONFIGURE = "ACCESS_MANAGEMENT.configure" as const;

const BREADCRUMB: readonly BreadcrumbItem[] = [
    { label: "Settings", icon: SettingsIcon },
    { label: "Sessions", href: "/settings/sessions" },
    { label: "Session details" },
];

const TITLE = "Session Details";
const DESCRIPTION =
    "Review this session's activity, device information and timeout settings.";

/**
 * One session (spec 0008 AC-10 to AC-17): who and where, Terminate, and the
 * timeout, or why it ended. Polls every 30 seconds while active.
 */
export function SessionDetailScreen({ sessionId }: { sessionId: string }) {
    const portal = useSessionsPortal();
    const query = useQuery(sessionsQueries.detail(portal, sessionId));

    if (query.isPending) return <SessionDetailSkeleton />;

    if (query.isError && query.error.code === "SESSION_NOT_FOUND") {
        return <SessionNotFound />;
    }

    if (query.isError && !query.data) {
        return (
            <div className="flex flex-col gap-8">
                <PageHeader title={TITLE} breadcrumb={BREADCRUMB} />
                <div className="border-border bg-card rounded-xl border shadow-xs">
                    <QueryErrorState
                        error={query.error}
                        onRetry={() => void query.refetch()}
                        title="We could not load this session"
                    />
                </div>
            </div>
        );
    }

    return <SessionDetailView session={query.data} />;
}

function SessionDetailView({ session }: { session: SessionDetail }) {
    const active = session.status === "ACTIVE";
    // Terminate unmounts its own button, so focus goes back to the page title.
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={TITLE}
                titleRef={titleRef}
                description={DESCRIPTION}
                breadcrumb={BREADCRUMB}
                actions={
                    active && !session.current ? (
                        <Can permission={SESSIONS_CONFIGURE}>
                            <TerminateAction
                                sessionId={session.sessionId}
                                returnFocusTo={titleRef}
                            />
                        </Can>
                    ) : undefined
                }
            />
            <div className="flex flex-col gap-6">
                <SessionOverviewCard session={session} />
                {active ? (
                    <Can
                        permission={SESSIONS_CONFIGURE}
                        fallback={<SessionTimeoutReadOnly session={session} />}
                    >
                        <SessionTimeoutCard session={session} />
                    </Can>
                ) : (
                    <SessionEndedCard session={session} />
                )}
            </div>
        </div>
    );
}

/** The danger outline button and its confirm (AC-11, AC-12). */
function TerminateAction({
    sessionId,
    returnFocusTo,
}: {
    sessionId: string;
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    const terminate = useTerminateSession(sessionId);
    return (
        <>
            <Button
                variant="destructive-outline"
                size="lg"
                onClick={terminate.onTerminate}
            >
                <XIcon data-icon="inline-start" aria-hidden="true" />
                Terminate session
            </Button>
            <ConfirmDialog
                {...terminate.confirmDialog}
                returnFocusTo={returnFocusTo}
                tone="danger"
                title="Terminate session?"
                description="Are you sure you want to terminate this user's active session? They will be signed out immediately and will need to log in again."
                confirmLabel="Terminate session"
            />
        </>
    );
}

/** Name, email, badges, then the three column grid (AC-10). */
function SessionOverviewCard({ session }: { session: SessionDetail }) {
    const hasName = Boolean(session.user.fullName?.trim());
    const now = useNow();
    return (
        <section
            aria-label="Session overview"
            className="border-border bg-card flex flex-col gap-6 rounded-xl border p-6 shadow-sm"
        >
            <div className="border-border flex flex-wrap items-start justify-between gap-4 border-b pb-6">
                <div className="flex min-w-0 flex-col gap-1">
                    <h2 className="text-foreground flex flex-wrap items-center gap-2 text-lg font-semibold break-words">
                        {displayName(session.user)}
                        {session.current && <ThisDeviceBadge />}
                    </h2>
                    {hasName && (
                        <p className="text-muted-foreground text-sm break-words">
                            {session.user.email}
                        </p>
                    )}
                </div>
                <SessionStatusBadge status={session.status} size="md" />
            </div>
            <DetailGrid
                columns={3}
                items={[
                    { label: "Role", value: orNotRecorded(session.roleName) },
                    {
                        label: "Browser & operating system",
                        value: orNotRecorded(session.device),
                    },
                    {
                        label: "Last activity",
                        value: (
                            <RelativeTime
                                value={session.lastActivityAt}
                                now={now}
                            />
                        ),
                    },
                    {
                        label: "Organization",
                        value: orNotRecorded(session.organisationName),
                    },
                    {
                        label: "IP address",
                        value: orNotRecorded(session.ipAddress),
                    },
                    { label: "Session ID", value: session.sessionId },
                ]}
            />
        </section>
    );
}

/** In place of the timeout card once the session has ended (AC-16). */
function SessionEndedCard({ session }: { session: SessionDetail }) {
    return (
        <SectionCard title="Session ended">
            <DetailGrid
                columns={3}
                items={[
                    {
                        label: "Ended at",
                        value: session.endedAt
                            ? formatDateTime(session.endedAt)
                            : orNotRecorded(null),
                    },
                    {
                        label: "Reason",
                        value: orNotRecorded(
                            sessionEndedReasonLabel(session.endedReason),
                        ),
                    },
                    ...(session.endedBy
                        ? [{ label: "Ended by", value: session.endedBy }]
                        : []),
                ]}
            />
        </SectionCard>
    );
}

/** AC-17: the session id is unknown, or the session is gone. */
function SessionNotFound() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader title={TITLE} breadcrumb={BREADCRUMB} />
            <div className="border-border bg-card rounded-xl border shadow-xs">
                <StatePanel
                    icon={SearchXIcon}
                    title="This session no longer exists"
                    action={
                        <Link
                            href="/settings/sessions"
                            className={buttonVariants({
                                variant: "secondary",
                                size: "sm",
                            })}
                        >
                            Back to Sessions
                        </Link>
                    }
                />
            </div>
        </div>
    );
}

function SessionDetailSkeleton() {
    return (
        <div aria-busy="true" className="flex flex-col gap-8">
            <span className="sr-only" role="status">
                Loading session
            </span>
            <div className="flex flex-col gap-4">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-8 w-64" />
                <Skeleton className="h-4 w-96 max-w-full" />
            </div>
            <Skeleton className="h-56 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
        </div>
    );
}
