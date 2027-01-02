"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PlusIcon, UsersRoundIcon, WatchIcon } from "lucide-react";

import {
    DataTable,
    toTableStatus,
    type DataTableColumn,
} from "@/components/patterns/data-table";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { PageHeader } from "@/components/patterns/page";
import { AccessDeniedState } from "@/components/patterns/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
    askAgain,
    clinicalMutations,
    clinicalQueries,
} from "@/features/clinical/api/clinicalQueries";
import {
    alertWords,
    deviceName,
    isUnlinked,
} from "@/features/clinical/components/biometrics/DeviceDetailScreen";
import {
    NOT_RECORDED,
    StateBadge,
    clinicalStyle,
} from "@/features/clinical/components/ClinicalBits";
import { CONNECTION_STATUS } from "@/features/clinical/components/clinicalStatus";
import { RefreshNotice } from "@/features/clinical/components/RefreshNotice";
import { patientOptions } from "@/features/clinical/components/reviews/ScheduleReviewDialog";
import { sendOnce } from "@/features/clinical/lib/saving";
import type { Device } from "@/features/clinical/types";
import { NotYet } from "@/features/finance/components/FinanceBits";
import { LinkPatientDeviceDialog } from "@/features/patients/components/detail/LinkPatientDeviceDialog";
import { CONSENT_STATE, DEVICE_TYPES } from "@/features/patients/patientLabels";
import type { DeviceInput } from "@/features/patients/types";
import { Can } from "@/features/permissions/components/Can";
import { pickersQueries } from "@/features/pickers/api/pickersQueries";
import {
    ApiClientError,
    isAccessDenied,
    toApiClientError,
} from "@/lib/api/errors";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const COLUMNS: DataTableColumn<Device>[] = [
    {
        id: "device",
        header: "Device",
        cell: deviceName,
        rowLink: true,
        className: "whitespace-nowrap",
    },
    {
        id: "id",
        header: "Device ID",
        cell: device => device.deviceRef || NOT_RECORDED,
    },
    {
        id: "reading",
        header: "Last Successful Reading",
        cell: device =>
            device.lastReadingAt ? (
                formatDateTime(device.lastReadingAt)
            ) : (
                <NotYet label="No reading yet" />
            ),
        className: "whitespace-nowrap",
    },
    {
        id: "pairing",
        header: "BLE Pairing",
        cell: device => (isUnlinked(device) ? "Not paired" : "Paired"),
        className: "whitespace-nowrap",
    },
    {
        id: "alerts",
        header: "Alerts",
        cell: alertWords,
        className: "whitespace-nowrap",
    },
    {
        id: "connection",
        header: "Connection Status",
        cell: device => (
            <StateBadge
                styles={CONNECTION_STATUS}
                value={
                    isUnlinked(device) ? "UNLINKED" : device.connectionStatus
                }
            />
        ),
    },
];

const NO_ONE = {
    icon: UsersRoundIcon,
    title: "No patient selected",
    text: "Choose a patient above to view their linked devices, consent status, and association history.",
};

/**
 * Biometric Device Management (spec 0011): pick a patient, see their
 * consent and linked BLE devices, and link another. The patient lives in the
 * URL (`?patient=`).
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
    const patientId = search.get("patient");
    const patients = useQuery(pickersQueries.options("patients"));
    const query = useQuery({
        ...clinicalQueries.biometrics(patientId ?? ""),
        enabled: patientId !== null,
    });
    const [linkOpen, setLinkOpen] = React.useState(false);
    const labelId = React.useId();

    const denied = isAccessDenied(query.error);
    const data = patientId && !denied ? query.data : undefined;
    // Linked devices first. The API sends both kinds together.
    const devices = (data?.devices ?? []).toSorted(
        (a, b) => Number(isUnlinked(a)) - Number(isUnlinked(b)),
    );
    const linked = devices.filter(device => !isUnlinked(device)).length;
    const options = patientOptions(patients.data);
    const name =
        patients.data?.find(({ id }) => id === patientId)?.name ||
        devices.find(device => device.patientName)?.patientName ||
        "This patient";
    // ASSUMED: an id that is not a UUID answers 400. An unknown one is 404.
    const unknown =
        !data && (query.error?.status === 404 || query.error?.status === 400);

    const choosePatient = (id: string | null) => {
        const params = new URLSearchParams(search.toString());
        if (id) params.set("patient", id);
        else params.delete("patient");
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    };

    const linkButton = (
        <Button
            variant="secondary"
            size="lg"
            onClick={() => data && setLinkOpen(true)}
        >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Link Device
        </Button>
    );

    const consent = clinicalStyle(CONSENT_STATE, data?.consentStatus ?? null);

    return (
        <>
            <RefreshNotice queries={[query]} />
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
                        value={patientId}
                        onValueChange={value =>
                            choosePatient((value as string | null) ?? null)
                        }
                    >
                        <SelectTrigger aria-labelledby={labelId}>
                            <SelectValue
                                data-placeholder={patientId ? undefined : ""}
                            >
                                {() =>
                                    patientId
                                        ? (options.find(
                                              ({ value }) =>
                                                  value === patientId,
                                          )?.label ?? name)
                                        : "Select a patient"
                                }
                            </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            {options.map(({ value, label }) => (
                                <SelectItem key={value} value={value}>
                                    {label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {patients.isError && (
                        <p role="alert" className="text-danger text-sm">
                            We could not load the patients.{" "}
                            <Button
                                variant="link"
                                className="h-auto p-0"
                                onClick={() => void patients.refetch()}
                            >
                                Try again
                            </Button>
                        </p>
                    )}
                </div>
                {data && (
                    <div className="flex flex-col items-end gap-1.5">
                        <span className="text-foreground text-sm font-semibold">
                            Device/Data Integration Consent
                        </span>
                        <Badge tone={consent.tone} size="md">
                            {consent.label}
                        </Badge>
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
                            {data
                                ? `Linked devices (${linked})`
                                : "Linked devices"}
                        </h2>
                        <p className="text-subtle-foreground text-sm">
                            View and manage biometric devices assigned to a
                            selected patient, including their pairing and
                            connection status.
                        </p>
                    </div>
                    <Can permission="CLINICAL_MANAGEMENT.write">
                        {data ? (
                            linkButton
                        ) : (
                            <DisabledReason
                                reason={
                                    patientId
                                        ? "This patient’s devices are not loaded."
                                        : "Select a patient first."
                                }
                            >
                                {linkButton}
                            </DisabledReason>
                        )}
                    </Can>
                </div>
                {denied ? (
                    <AccessDeniedState />
                ) : (
                    <DataTable
                        embedded
                        label={data ? `${name}’s devices` : "Linked devices"}
                        columns={COLUMNS}
                        data={devices}
                        getRowId={device => device.id}
                        getRowHref={device =>
                            `/clinical/biometrics/${encodeURIComponent(device.id)}`
                        }
                        // Every device shows, with no paging.
                        page={1}
                        totalPages={1}
                        onPageChange={() => {}}
                        sort={null}
                        onSortChange={() => {}}
                        status={
                            !patientId || unknown || data
                                ? "success"
                                : toTableStatus(query)
                        }
                        onRetry={() => void query.refetch()}
                        empty={
                            !patientId
                                ? NO_ONE
                                : unknown
                                  ? {
                                        icon: UsersRoundIcon,
                                        title: "Patient not found",
                                        text: "We could not find this patient. Choose another one above.",
                                    }
                                  : {
                                        icon: WatchIcon,
                                        title: "No devices linked yet",
                                        text: `Link a BLE device to start collecting ${name === "This patient" ? "this patient" : name}’s readings.`,
                                    }
                        }
                        hasActiveFilters={false}
                        onClearFilters={() => {}}
                        viewKey={patientId ?? "none"}
                    />
                )}
            </section>

            {data && patientId && (
                <LinkDevice
                    key={patientId}
                    patientId={patientId}
                    name={name}
                    open={linkOpen}
                    onOpenChange={setLinkOpen}
                />
            )}
        </>
    );
}

/** What each refusal means, in place of the server's own words. */
const LINK_REFUSED: Record<string, string> = {
    CONSENT_REQUIRED:
        "This patient has not given consent for device data. Record their consent first.",
    DEVICE_IN_USE:
        "This device ID is already linked to a patient. Check the ID, or unlink it there first.",
};

/** Links a device with the same dialog People & Care uses. */
function LinkDevice({
    patientId,
    name,
    open,
    onOpenChange,
}: {
    patientId: string;
    name: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const queryClient = useQueryClient();
    const linking = useMutation(
        clinicalMutations.linkDevice(queryClient, patientId),
    );
    const link = async (input: DeviceInput) => {
        const result = await sendOnce(
            async () => {
                try {
                    await linking.mutateAsync(input);
                } catch (thrown) {
                    const error = toApiClientError(thrown);
                    throw new ApiClientError({
                        status: error.status,
                        code: error.code,
                        message: LINK_REFUSED[error.code] ?? error.message,
                    });
                }
            },
            () => askAgain(queryClient, "devices"),
        );
        if (result !== "saved") {
            if (typeof result === "object") notify.error(result.refused);
            throw new Error("Not linked"); // Keeps the dialog and what was typed.
        }
        notify.success(
            "Device linked successfully",
            `${DEVICE_TYPES[input.deviceType]} ${input.deviceRef} is now linked to ${name === "This patient" ? "this patient" : name}.`,
        );
    };
    return (
        <LinkPatientDeviceDialog
            open={open}
            onOpenChange={onOpenChange}
            onSave={link}
        />
    );
}
