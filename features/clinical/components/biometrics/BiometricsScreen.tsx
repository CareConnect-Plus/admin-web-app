"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PlusIcon, UsersRoundIcon, WatchIcon } from "lucide-react";

import {
    DataTable,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { PageHeader } from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { LinkDeviceDialog } from "@/features/clinical/components/biometrics/LinkDeviceDialog";
import { wait } from "@/features/clinical/components/ClinicalBits";
import {
    CONNECTION_STATUS,
    CONSENT_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import type { LinkDeviceInput } from "@/features/clinical/hooks/useLinkDeviceController";
import {
    DEVICE_LINKER,
    DEVICE_TYPES,
    PATIENT_CONSENT,
    devicesFor,
    type BiometricDevice,
} from "@/features/clinical/stubs/devices";
import {
    CLINICAL_PATIENTS,
    findClinicalPatient,
} from "@/features/clinical/stubs/people";
import { NotYet, StatusBadge } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const PAGE_SIZE = 10;

export const deviceHref = (d: BiometricDevice) =>
    `/clinical/biometrics/${encodeURIComponent(d.deviceId)}`;

const columns: DataTableColumn<BiometricDevice>[] = [
    {
        id: "device",
        header: "Device",
        cell: d => DEVICE_TYPES[d.type].name,
        rowLink: true,
        className: "whitespace-nowrap",
    },
    { id: "id", header: "Device ID", cell: d => d.deviceId },
    {
        id: "reading",
        header: "Last Successful Reading",
        cell: d =>
            d.lastReadingAt ? (
                formatDateTime(d.lastReadingAt)
            ) : (
                <NotYet label="No reading yet" />
            ),
        className: "whitespace-nowrap",
    },
    {
        id: "pairing",
        header: "BLE Pairing",
        cell: d => (d.paired ? "Paired" : "Not paired"),
    },
    {
        id: "alerts",
        header: "Alerts",
        cell: d => d.alert ?? "No active alerts",
        className: "whitespace-nowrap",
    },
    {
        id: "connection",
        header: "Connection Status",
        cell: d => (
            <StatusBadge status={d.connection} styles={CONNECTION_STATUS} />
        ),
    },
];

/**
 * Biometric Device Management (spec 0011): pick a patient, see their
 * consent and linked BLE devices, and link another. The patient lives in the
 * URL (`?patient=`). UI only.
 */
export function BiometricsScreen() {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Biometric Device Management"
                description="Manage the Bluetooth Low Energy (BLE) devices linked to a patient."
            />
            <React.Suspense
                fallback={
                    <div aria-busy="true" className="flex flex-col gap-6">
                        <span role="status" className="sr-only">
                            Loading devices
                        </span>
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-80 w-full" />
                    </div>
                }
            >
                <BiometricsBody />
            </React.Suspense>
        </div>
    );
}

function BiometricsBody() {
    const router = useRouter();
    const pathname = usePathname();
    const search = useSearchParams();
    const patient = findClinicalPatient(search.get("patient") ?? "");
    const [page, setPage] = React.useState(1);
    const [linkOpen, setLinkOpen] = React.useState(false);
    // STUB: devices linked in this session, until the link mutation exists.
    const [linked, setLinked] = React.useState<BiometricDevice[]>([]);
    const labelId = React.useId();

    const devices = patient
        ? [
              ...linked.filter(d => d.patient.id === patient.id),
              ...devicesFor(patient.id), // STUB: becomes the patient devices query
          ]
        : [];
    const totalPages = Math.max(1, Math.ceil(devices.length / PAGE_SIZE));
    const consent = patient ? PATIENT_CONSENT[patient.id] : undefined;

    const choosePatient = (id: string | null) => {
        const params = new URLSearchParams(search.toString());
        if (id) params.set("patient", id);
        else params.delete("patient");
        setPage(1);
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    };

    const link = async (input: LinkDeviceInput) => {
        if (!patient) return;
        await wait(600); // STUB: becomes the link device mutation
        const at = new Date().toISOString();
        const name = DEVICE_TYPES[input.type].name;
        setLinked(current => [
            {
                deviceId: input.deviceId,
                type: input.type,
                patient,
                connection: "DISCONNECTED",
                paired: false,
                lastReadingAt: null,
                alert: null,
                alertRaisedAt: null,
                inactivityHours: input.inactivityHours,
                linkedBy: DEVICE_LINKER,
                linkedAt: at,
                history: [
                    {
                        title: `${name} linked · ${input.deviceId}`,
                        detail: `${DEVICE_LINKER.name} · ${DEVICE_LINKER.role}`,
                        at,
                    },
                ],
            },
            ...current,
        ]);
        notify.success(
            "Device linked successfully",
            `${name} ${input.deviceId} is now linked to ${patient.name}.`,
        );
    };

    const linkButton = (
        <Button
            variant="secondary"
            size="lg"
            onClick={() => patient && setLinkOpen(true)}
        >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Link Device
        </Button>
    );

    return (
        <>
            <section
                aria-label="Patient"
                className="border-border bg-card flex flex-wrap items-center justify-between gap-6 rounded-xl border p-4 shadow-sm"
            >
                <div className="flex w-full max-w-[450px] flex-col gap-1.5">
                    <span
                        id={labelId}
                        className="text-foreground text-sm font-medium"
                    >
                        Select Patient
                    </span>
                    <Select
                        value={patient?.id ?? null}
                        onValueChange={value =>
                            choosePatient((value as string | null) ?? null)
                        }
                    >
                        <SelectTrigger aria-labelledby={labelId}>
                            <SelectValue
                                data-placeholder={patient ? undefined : ""}
                            >
                                {(value: unknown) =>
                                    findClinicalPatient(String(value ?? ""))
                                        ?.name ?? "Select a patient"
                                }
                            </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            {CLINICAL_PATIENTS.map(p => (
                                <SelectItem key={p.id} value={p.id}>
                                    {p.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                {consent && (
                    <div className="flex flex-col items-end gap-1.5">
                        <span className="text-foreground text-sm font-semibold">
                            Device/Data Integration Consent
                        </span>
                        <StatusBadge
                            status={consent}
                            styles={CONSENT_STATUS}
                            size="md"
                            dot={false}
                        />
                    </div>
                )}
            </section>

            <section
                aria-labelledby={`${labelId}-devices`}
                className="border-border bg-card flex flex-col rounded-xl border pt-6 pb-4 shadow-sm"
            >
                <div className="flex flex-wrap items-start justify-between gap-4 px-6 pb-5">
                    <div className="flex min-w-0 flex-col gap-1">
                        <h2
                            id={`${labelId}-devices`}
                            className="text-foreground text-lg font-semibold"
                        >
                            {patient
                                ? `Linked devices (${devices.length})`
                                : "Linked devices"}
                        </h2>
                        <p className="text-subtle-foreground text-sm">
                            View and manage biometric devices assigned to a
                            selected patient, including their pairing and
                            connection status.
                        </p>
                    </div>
                    <Can permission="CLINICAL_MANAGEMENT.write">
                        {patient ? (
                            linkButton
                        ) : (
                            <DisabledReason reason="Select a patient first.">
                                {linkButton}
                            </DisabledReason>
                        )}
                    </Can>
                </div>
                <DataTable
                    embedded
                    label={
                        patient
                            ? `${patient.name}’s linked devices`
                            : "Linked devices"
                    }
                    columns={columns}
                    data={devices.slice(
                        (page - 1) * PAGE_SIZE,
                        page * PAGE_SIZE,
                    )}
                    getRowId={d => d.deviceId}
                    getRowHref={deviceHref}
                    getRowLabel={d =>
                        `${DEVICE_TYPES[d.type].name}, ${d.deviceId}`
                    }
                    page={page}
                    totalPages={totalPages}
                    onPageChange={setPage}
                    pageSize={PAGE_SIZE}
                    alwaysShowPagination
                    sort={null}
                    onSortChange={() => {}}
                    status="success" // STUB: becomes toTableStatus(query)
                    onRetry={() => {}} // STUB: becomes the query's refetch
                    empty={
                        patient
                            ? {
                                  icon: WatchIcon,
                                  title: "No devices linked yet",
                                  text: `Link a BLE device to start collecting ${patient.name}’s readings.`,
                              }
                            : {
                                  icon: UsersRoundIcon,
                                  title: "No patient selected",
                                  text: "Choose a patient above to view their linked devices, consent status, and association history.",
                              }
                    }
                    hasActiveFilters={false}
                    onClearFilters={() => {}}
                    viewKey={patient?.id ?? "none"}
                />
            </section>

            {patient && (
                <LinkDeviceDialog
                    open={linkOpen}
                    onOpenChange={setLinkOpen}
                    onSave={link}
                />
            )}
        </>
    );
}
