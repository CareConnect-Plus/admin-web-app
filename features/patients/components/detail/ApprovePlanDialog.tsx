"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
    ActionDialogFooter,
    ActionDialogShell,
    useDialogAction,
} from "@/components/patterns/dialogs/action-dialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    patientsKeys,
    patientsMutations,
    patientsQueries,
} from "@/features/patients/api/patientsQueries";
import { listText } from "@/features/patients/patientLabels";
import type { PlanWarnings } from "@/features/patients/safety";
import type { CarePlanDetail } from "@/features/patients/types";
import { notify } from "@/lib/notify";

/**
 * Approve a draft (Figma node 4676:100600), after a fresh check for doubled
 * medication and for changes to the draft (spec 0031 AC-18, not drawn). Give it
 * a new `key` each time it opens: the draft it starts with is the one the admin
 * read.
 */
export function ApprovePlanDialog({
    patientId,
    detail,
    open,
    onOpenChange,
    returnFocusTo,
}: {
    patientId: string;
    detail: CarePlanDetail;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    const [draft] = React.useState(detail);
    const cancelRef = React.useRef<HTMLButtonElement>(null);
    const { pending, run, handleOpenChange, finalFocus } = useDialogAction({
        open,
        onOpenChange,
        returnFocusTo,
    });
    const queryClient = useQueryClient();
    const approval = useMutation(
        patientsMutations.approveCarePlan(queryClient, patientId),
    );
    const check = useQuery({
        ...patientsQueries.approvalCheck(patientId, draft),
        // Approving refreshes every patient query. This one is done by then.
        enabled: open && approval.isIdle,
    });
    const { version } = draft;

    const approve = async () => {
        // The dialog may have been open for a while, so check once more. Any
        // difference shows first, and the admin decides again.
        const before = JSON.stringify(check.data);
        const now = await check.refetch();
        if (now.isError || JSON.stringify(now.data) !== before)
            throw new Error("The draft or the medication list changed");
        await approval.mutateAsync(version.id);
        notify.success(
            "Care plan approved successfully",
            `Version ${version.version} is approved. Schedule visits using the frequency, duration and assignments recorded.`,
        );
    };
    const reload = () => {
        void queryClient.invalidateQueries({
            queryKey: patientsKeys.part(patientId, "care-plans"),
        });
        onOpenChange(false);
    };

    return (
        <ActionDialogShell
            kind="alert"
            open={open}
            onOpenChange={handleOpenChange}
            tone="success"
            title="Approve Care Plan?"
            description="By approving, you confirm that this plan accurately reflects the patient’s clinical needs and is ready for care delivery."
            pending={pending}
            initialFocus={cancelRef}
            finalFocus={finalFocus}
        >
            {check.isPending ? (
                <p
                    role="status"
                    className="text-muted-foreground text-sm leading-[normal]"
                >
                    Checking the patient&apos;s medication list…
                </p>
            ) : check.isError ? (
                <Alert tone="danger" title="We could not load this draft">
                    Try again before you approve it.
                </Alert>
            ) : check.data.changed ? (
                <Alert tone="danger" title="This draft has changed">
                    Someone changed it after you opened it. Reload and read it
                    again before you approve.
                </Alert>
            ) : (
                <MedicationWarnings warnings={check.data.warnings} />
            )}
            <ActionDialogFooter>
                <Button
                    ref={cancelRef}
                    variant="secondary"
                    disabled={pending}
                    onClick={() => handleOpenChange(false)}
                >
                    Cancel
                </Button>
                {check.isError ? (
                    <Button
                        loading={check.isFetching}
                        onClick={() => void check.refetch()}
                    >
                        Try again
                    </Button>
                ) : check.data?.changed ? (
                    <Button onClick={reload}>Reload</Button>
                ) : (
                    <Button
                        disabled={check.isPending}
                        loading={pending}
                        onClick={() => void run(approve)}
                    >
                        Approve Care Plan
                    </Button>
                )}
            </ActionDialogFooter>
        </ActionDialogShell>
    );
}

function MedicationWarnings({ warnings }: { warnings: PlanWarnings | null }) {
    if (!warnings)
        return (
            <Alert tone="warning" title="Medication list not checked">
                We could not check if the patient already takes a medication on
                this plan. Check the Health profile tab before you approve.
            </Alert>
        );
    const { already, returning } = warnings;
    return (
        <>
            {already.length > 0 && (
                <Alert
                    tone="warning"
                    title="Already on this patient's medication list"
                >
                    {`${listText(already)}. Approving may add ${already.length === 1 ? "it" : "them"} twice.`}
                </Alert>
            )}
            {returning.length > 0 && (
                <Alert
                    tone="warning"
                    title="Removed from the medication list earlier"
                >
                    {`${listText(returning)}. Approving adds ${returning.length === 1 ? "it" : "them"} again.`}
                </Alert>
            )}
        </>
    );
}
