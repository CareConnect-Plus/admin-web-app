"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { DownloadIcon, UserRoundXIcon } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { Button, buttonVariants } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EditIcon, MoreIcon } from "@/features/admins/icons";
import { patientsMutations } from "@/features/patients/api/patientsQueries";
import { AssessmentTab } from "@/features/patients/components/detail/AssessmentTab";
import { CarePlanTab } from "@/features/patients/components/detail/CarePlanTab";
import { ConsentsTab } from "@/features/patients/components/detail/ConsentsTab";
import { DischargeFlow } from "@/features/patients/components/detail/DischargeFlow";
import { DosesTab } from "@/features/patients/components/detail/DosesTab";
import { FamilyTab } from "@/features/patients/components/detail/FamilyTab";
import { HealthTab } from "@/features/patients/components/detail/HealthTab";
import { OverviewTab } from "@/features/patients/components/detail/OverviewTab";
import { VisitsTab } from "@/features/patients/components/detail/VisitsTab";
import {
    PatientAction,
    patientBreadcrumb,
    PatientHeader,
    PATIENTS_PATH,
} from "@/features/patients/components/PatientBits";
import { PatientGate } from "@/features/patients/components/PatientGate";
import { Can } from "@/features/permissions/components/Can";
import type { PatientDetail } from "@/features/patients/types";
import { downloadBlob } from "@/lib/csv";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

// CareRequestTab is built but has no endpoint, so it is not here yet.
const TABS = [
    { value: "overview", label: "Overview", Panel: OverviewTab },
    { value: "assessment", label: "Assessment", Panel: AssessmentTab },
    { value: "care-plan", label: "Care plan", Panel: CarePlanTab },
    { value: "health", label: "Health profile", Panel: HealthTab },
    { value: "visits", label: "Visit history", Panel: VisitsTab },
    { value: "emar", label: "eMAR", Panel: DosesTab },
    { value: "family", label: "Family members", Panel: FamilyTab },
    { value: "consents", label: "Consents", Panel: ConsentsTab },
] as const;

const tabParam = parseAsStringLiteral(TABS.map(tab => tab.value)).withDefault(
    "overview",
);

/** One patient's record (spec 0031): its tabs, Edit, export and discharge. */
export function PatientDetailScreen({ patientId }: { patientId: string }) {
    return (
        <PatientGate patientId={patientId}>
            {patient => (
                <React.Suspense>
                    <PatientRecord patient={patient} />
                </React.Suspense>
            )}
        </PatientGate>
    );
}

function PatientRecord({ patient }: { patient: PatientDetail }) {
    const [tab, setTab] = useQueryState("tab", tabParam);
    const exporting = useMutation(patientsMutations.exportRecord(patient.id));
    const exportRecord = () =>
        exporting.mutate(undefined, {
            onSuccess: file => {
                downloadBlob(
                    `patient-${patient.patientCode ?? patient.id}.csv`,
                    file,
                );
                notify.success(
                    "Patient record exported",
                    "Check your downloads folder for the CSV file.",
                );
            },
        });
    const [discharging, setDischarging] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);

    return (
        <div className="flex flex-col gap-8">
            <PatientHeader
                patient={patient}
                titleRef={titleRef}
                breadcrumb={patientBreadcrumb("Patient detail")}
                actions={
                    <div className="flex items-center gap-4">
                        <PatientAction patient={patient}>
                            <Link
                                href={`${PATIENTS_PATH}/edit/${patient.id}`}
                                className={cn(
                                    buttonVariants({ size: "lg" }),
                                    "gap-2 text-base font-semibold",
                                )}
                            >
                                <EditIcon className="size-6" />
                                Edit
                            </Link>
                        </PatientAction>
                        {/* Also for a discharged patient, so not a PatientAction. */}
                        <Can permission="PATIENT_CARE.write">
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    render={
                                        <Button
                                            variant="secondary"
                                            size="lg"
                                            className="w-9 px-0"
                                            aria-label="More actions"
                                        >
                                            <MoreIcon className="size-5" />
                                        </Button>
                                    }
                                />
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem
                                        disabled={exporting.isPending}
                                        onClick={exportRecord}
                                    >
                                        <DownloadIcon
                                            aria-hidden="true"
                                            className="text-muted-foreground size-5"
                                        />
                                        Export patient record
                                    </DropdownMenuItem>
                                    <PatientAction patient={patient}>
                                        <DropdownMenuItem
                                            onClick={() => setDischarging(true)}
                                        >
                                            <UserRoundXIcon
                                                aria-hidden="true"
                                                className="text-muted-foreground size-5"
                                            />
                                            Discharge patient
                                        </DropdownMenuItem>
                                    </PatientAction>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </Can>
                    </div>
                }
            />
            <Tabs
                value={tab}
                onValueChange={value => void setTab(value as typeof tab)}
                className="gap-6"
            >
                <TabsList variant="pill" aria-label="Patient record sections">
                    {TABS.map(item => (
                        <TabsTrigger key={item.value} value={item.value}>
                            {item.label}
                        </TabsTrigger>
                    ))}
                </TabsList>
                {TABS.map(({ value, Panel }) => (
                    <TabsContent key={value} value={value}>
                        <Panel patient={patient} />
                    </TabsContent>
                ))}
            </Tabs>
            <DischargeFlow
                patient={patient}
                open={discharging}
                onOpenChange={setDischarging}
                returnFocusTo={titleRef}
            />
        </div>
    );
}
