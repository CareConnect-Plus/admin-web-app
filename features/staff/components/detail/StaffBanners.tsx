"use client";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    NOT_RECORDED,
    TextLink,
    plural,
} from "@/features/clinical/components/ClinicalBits";
import { Can } from "@/features/permissions/components/Can";
import { visitsPath } from "@/features/staff/lib/staffRecords";
import type { StaffDetail } from "@/features/staff/types";
import { useNow } from "@/hooks/useNow";
import { formatDate, formatDateTime } from "@/lib/format";

/** What an admin should know before anything else about this person. */
export function StaffBanners({
    person,
    onCancelChange,
}: {
    person: StaffDetail;
    onCancelChange: () => void;
}) {
    const { staff, statusChange, visitsToReassign } = person;
    return (
        <>
            {staff.status === "INVITED" && (
                <InvitationBanner expiresAt={person.inviteExpiresAt} />
            )}
            {staff.status === "PENDING_VERIFICATION" && (
                <Alert tone="info">Waiting for an identity check.</Alert>
            )}
            {statusChange?.scheduled && (
                <Alert
                    tone="warning"
                    title={`${statusChange.status === "SUSPENDED" ? "Suspension" : "Deactivation"} scheduled for ${statusChange.effectiveOn ? formatDate(statusChange.effectiveOn) : "a date that is not recorded"}`}
                    action={
                        // Lifting a suspension uses the same call, so only
                        // Reinstate shows for someone who is suspended.
                        staff.status === "ACTIVE" ||
                        staff.status === "PENDING_VERIFICATION" ? (
                            <Can permission="CARE_STAFF.write">
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={onCancelChange}
                                >
                                    Cancel change
                                </Button>
                            </Can>
                        ) : undefined
                    }
                >
                    {`Reason: ${statusChange.reason || NOT_RECORDED}`}
                </Alert>
            )}
            {visitsToReassign > 0 && (
                <Alert
                    tone="warning"
                    title={`${plural(visitsToReassign, "upcoming visit needs", "upcoming visits need")} another person`}
                >
                    {visitsToReassign === 1 ? "It is" : "They are"} still
                    assigned to this person, who cannot work.{" "}
                    <Can permission="VISITS_OPERATIONS.read">
                        <TextLink href={visitsPath(staff.id, "upcoming")}>
                            See their upcoming visits
                        </TextLink>
                    </Can>
                </Alert>
            )}
        </>
    );
}

function InvitationBanner({ expiresAt }: { expiresAt: string | null }) {
    const now = useNow();
    if (!expiresAt)
        return (
            <Alert tone="info" title="Invitation sent">
                Expiry not recorded.
            </Alert>
        );
    return Date.parse(expiresAt) <= now ? (
        <Alert tone="warning" title="This invitation has expired">
            {`It expired on ${formatDateTime(expiresAt)}. Resend it to give them a new link.`}
        </Alert>
    ) : (
        <Alert tone="info" title="Invitation sent">
            {`It expires on ${formatDateTime(expiresAt)}.`}
        </Alert>
    );
}
