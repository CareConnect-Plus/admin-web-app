"use client";

import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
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
import { AssessmentTab } from "@/features/patients/components/detail/AssessmentTab";
import { CareRequestTab } from "@/features/patients/components/detail/CareRequestTab";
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
import { exportPatientRecord } from "@/features/patients/exportPatient";
import { usePatientsStub } from "@/features/patients/stubs/patients";
import type { Patient } from "@/features/patients/types";
import { cn } from "@/lib/utils";

const TABS = [
    { value: "overview", label: "Overview", Panel: OverviewTab },
    { value: "assessment", label: "Assessment", Panel: AssessmentTab },
    { value: "care-plan", label: "Care plan", Panel: CarePlanTab },
    { value: "health", label: "Health profile", Panel: HealthTab },
    { value: "visits", label: "Visit history", Panel: VisitsTab },
    { value: "care-request", label: "Care request", Panel: CareRequestTab },
    { value: "emar", label: "eMAR", Panel: DosesTab },
    { value: "family", label: "Family members", Panel: FamilyTab },
    { value: "consents", label: "Consents", Panel: ConsentsTab },
] as const;

const tabParam = parseAsStringLiteral(TABS.map(tab => tab.value)).withDefault(
    "overview",
);

/** One patient's record (spec 0031): its tabs, Edit, export and discharge. UI only. */
export function PatientDetailScreen({ patientId }: { patientId: string }) {
    const patient = usePatientsStub().find(p => p.id === patientId); // STUB: becomes the patient detail query
    if (!patient) notFound();
    return (
        <React.Suspense>
            <PatientDetail patient={patient} />
        </React.Suspense>
    );
}

function PatientDetail({ patient }: { patient: Patient }) {
    const [wanted, setTab] = useQueryState("tab", tabParam);
    // Only a patient who asked for care has a care request to show.
    const tabs = TABS.filter(
        item => item.value !== "care-request" || patient.careRequest,
    );
    const tab = tabs.some(item => item.value === wanted) ? wanted : "overview";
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
                                    onClick={() => exportPatientRecord(patient)}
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
                    </div>
                }
            />
            <Tabs
                value={tab}
                onValueChange={value => void setTab(value as typeof tab)}
                className="gap-6"
            >
                <TabsList variant="pill" aria-label="Patient record sections">
                    {tabs.map(item => (
                        <TabsTrigger key={item.value} value={item.value}>
                            {item.label}
                        </TabsTrigger>
                    ))}
                </TabsList>
                {tabs.map(({ value, Panel }) => (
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
