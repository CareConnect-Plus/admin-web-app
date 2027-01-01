"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { PageHeader } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Registered } from "@/features/patients/api/registerPatient";
import { patientsMutations } from "@/features/patients/api/patientsQueries";
import {
    nameOf,
    patientBreadcrumb,
    patientPath,
    PATIENTS_PATH,
} from "@/features/patients/components/PatientBits";
import { useDiscardGuard } from "@/features/roles/hooks/useDiscardGuard";
import {
    DETAIL_HEADER,
    DetailCard,
    HeaderText,
} from "@/features/training/components/TrainingBits";
import { toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

/**
 * Takes the form's place when a patient was added but some health answers were
 * not (spec 0031 AC-23, not drawn in the Figma). The answers live in memory
 * only, so leaving asks first.
 */
export function UnsavedAnswers({ created }: { created: Registered }) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const [answers, setAnswers] = React.useState({
        saved: created.saved,
        unsaved: created.unsaved,
    });
    const [problem, setProblem] = React.useState<string | null>(null);
    const retrying = useMutation(
        patientsMutations.retryAnswers(queryClient, created.patient.id),
    );
    const guard = useDiscardGuard(answers.unsaved.length > 0);
    const titleRef = React.useRef<HTMLHeadingElement>(null);
    React.useEffect(() => titleRef.current?.focus(), []);
    const health = `${patientPath(created.patient.id)}?tab=health`;

    const retry = async () => {
        setProblem(null);
        try {
            const next = await retrying.mutateAsync(answers);
            setAnswers(next);
            if (next.unsaved.length > 0) {
                setProblem("Some details still did not save. Try again.");
                return;
            }
            notify.success(
                "Health details saved",
                `${nameOf(created.patient)}'s health profile is complete.`,
            );
            router.push(PATIENTS_PATH);
        } catch (thrown) {
            if (toApiClientError(thrown).code !== "SESSION_ENDED")
                setProblem(
                    "We could not check what was already saved, so nothing was sent. Try again.",
                );
        }
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                className={DETAIL_HEADER}
                breadcrumb={patientBreadcrumb("Add patient")}
                title="Some health details were not saved"
                titleRef={titleRef}
                description={
                    <HeaderText>
                        {`${nameOf(created.patient)} has been added, but the details below are not on their health profile yet.`}
                    </HeaderText>
                }
            />
            <DetailCard title="Not saved yet" className="max-w-171">
                <ul className="text-foreground flex list-disc flex-col gap-2 pl-5 text-base leading-[normal]">
                    {answers.unsaved.map((answer, index) => (
                        <li key={index}>{answer.label}</li>
                    ))}
                </ul>
                {problem && <Alert tone="danger">{problem}</Alert>}
                <div className="flex flex-wrap gap-3">
                    <Button loading={retrying.isPending} onClick={retry}>
                        Try again
                    </Button>
                    <a
                        href={health}
                        target="_blank"
                        rel="noreferrer"
                        className={buttonVariants({ variant: "secondary" })}
                    >
                        Open health profile
                        <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                    <Button
                        variant="ghost"
                        disabled={retrying.isPending}
                        onClick={() => guard.leave(PATIENTS_PATH)}
                    >
                        Leave
                    </Button>
                </div>
            </DetailCard>
            <ConfirmDialog
                {...guard.dialog}
                tone="warning"
                title="Leave without saving these?"
                description="This list is not kept after you leave. Add the details by hand on the patient's health profile."
                confirmLabel="Leave"
            />
        </div>
    );
}
