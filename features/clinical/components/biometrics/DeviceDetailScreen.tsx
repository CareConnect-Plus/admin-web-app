"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Trash2Icon } from "lucide-react";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { ClashDialog, ConfirmDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { clinicalApi } from "@/features/clinical/api/clinicalApi";
import {
    askAgain,
    clinicalMutations,
    clinicalQueries,
    showRecord,
} from "@/features/clinical/api/clinicalQueries";
import {
    HistoryCard,
    NOT_RECORDED,
    StateBadge,
    ToneText,
    clinicalBreadcrumb,
    clinicalStyle,
    plural,
    when,
} from "@/features/clinical/components/ClinicalBits";
import { CONNECTION_STATUS } from "@/features/clinical/components/clinicalStatus";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { useDeviceThresholdController } from "@/features/clinical/hooks/useDeviceThresholdController";
import { checkClash, sendOnce } from "@/features/clinical/lib/saving";
import type { Device, DeviceDetail } from "@/features/clinical/types";
import { NO_CHANGES } from "@/features/patients/components/FormDialog";
import {
    CONSENT_STATE,
    DEVICE_TYPES,
    wordOf,
} from "@/features/patients/patientLabels";
import { Can } from "@/features/permissions/components/Can";
import { useCan } from "@/features/permissions/hooks/useCan";
import { useClash } from "@/hooks/useClash";
import { humanizeEnum } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = clinicalBreadcrumb(
    { label: "Biometric devices", href: "/clinical/biometrics" },
    "Biometric device detail",
);

/** The device's type in words. */
export function deviceName({ deviceType }: Device) {
    if (!deviceType) return "Device";
    return deviceType in DEVICE_TYPES
        ? wordOf(DEVICE_TYPES, deviceType)
        : humanizeEnum(deviceType);
}

export const isUnlinked = ({ status }: Device) => status === "UNPAIRED";

/**
 * One BLE device (spec 0011): its state, the inactivity limit, and the
 * patient it is linked to. An unlinked one can only be read.
 */
export function DeviceDetailScreen({ deviceId }: { deviceId: string }) {
    const query = useQuery(clinicalQueries.device(deviceId));
    return (
        <RecordPage query={query} label="this device">
            {detail => <DeviceRecord detail={detail} />}
        </RecordPage>
    );
}

function DeviceRecord({ detail }: { detail: DeviceDetail }) {
    const { device, consentStatus, history } = detail;
    const mayWrite = useCan("CLINICAL_MANAGEMENT.write");
    const unlinked = isUnlinked(device);
    const consent = clinicalStyle(CONSENT_STATE, consentStatus);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={deviceName(device)}
                titleAddon={
                    <StateBadge
                        styles={CONNECTION_STATUS}
                        value={device.connectionStatus}
                    />
                }
                description="Review device health and manage this patient association."
                breadcrumb={BREADCRUMB}
            />

            {device.connectionStatus === "INACTIVE" && (
                <Alert tone="warning" title="Inactivity threshold reached">
                    {`No reading within ${plural(device.inactivityHours, "hour", "hours")}. Last seen: ${when(device.lastSeenAt)}.`}
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Device details">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Device type",
                                    value: deviceName(device),
                                },
                                {
                                    label: "Device ID",
                                    value: device.deviceRef || NOT_RECORDED,
                                },
                                {
                                    label: "Connection status",
                                    value: clinicalStyle(
                                        CONNECTION_STATUS,
                                        device.connectionStatus,
                                    ).label,
                                },
                                {
                                    label: "BLE pairing status",
                                    value: unlinked ? "Not paired" : "Paired",
                                },
                                {
                                    label: "Battery",
                                    value:
                                        device.batteryPercent === null
                                            ? NOT_RECORDED
                                            : `${device.batteryPercent}%`,
                                },
                                {
                                    label: "Last successful reading",
                                    value: device.lastReadingAt
                                        ? [
                                              device.lastReading,
                                              when(device.lastReadingAt),
                                          ]
                                              .filter(Boolean)
                                              .join(" · ")
                                        : "No reading yet",
                                },
                                {
                                    label: "Alerts",
                                    value: alertWords(device),
                                },
                            ]}
                        />
                    </SectionCard>

                    {mayWrite && !unlinked ? (
                        <ThresholdCard now={device} />
                    ) : (
                        <SectionCard title="Inactivity alert settings">
                            <DetailGrid
                                columns={1}
                                items={[
                                    {
                                        label: "Inactivity alert threshold",
                                        value: plural(
                                            device.inactivityHours,
                                            "hour",
                                            "hours",
                                        ),
                                    },
                                ]}
                            />
                        </SectionCard>
                    )}
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Patient association">
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Patient",
                                    value: device.patientName || NOT_RECORDED,
                                },
                                {
                                    label: "Device/Data Integration Consent",
                                    value: (
                                        <ToneText tone={consent.tone}>
                                            {consent.label}
                                        </ToneText>
                                    ),
                                },
                                {
                                    label: "Linked by",
                                    value: device.linkedByName || NOT_RECORDED,
                                },
                                {
                                    label: "Linked on",
                                    value: when(device.linkedAt),
                                },
                                ...(unlinked
                                    ? [
                                          {
                                              label: "Unlinked on",
                                              value: when(device.unlinkedAt),
                                          },
                                      ]
                                    : []),
                            ]}
                        />
                        {!unlinked && (
                            <Can permission="CLINICAL_MANAGEMENT.write">
                                <UnlinkDevice device={device} />
                            </Can>
                        )}
                    </SectionCard>
                    <HistoryCard
                        title="Association history"
                        history={history}
                    />
                </div>
            </div>
        </div>
    );
}

export const alertWords = ({ alerts }: Device) =>
    alerts > 0 ? plural(alerts, "alert", "alerts") : "No alerts";

function UnlinkDevice({ device }: { device: Device }) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const [open, setOpen] = React.useState(false);
    const unlinking = useMutation(
        clinicalMutations.unlinkDevice(
            queryClient,
            device.id,
            device.patientId,
        ),
    );
    const unlink = async () => {
        const result = await sendOnce(
            () => unlinking.mutateAsync(),
            () => askAgain(queryClient, "devices"),
        );
        if (typeof result === "object") notify.error(result.refused);
        if (result !== "saved") return;
        notify.success(
            "Device unlinked successfully",
            "The biometric device has been successfully unassigned from the patient.",
        );
        router.push(
            device.patientId
                ? `/clinical/biometrics?patient=${encodeURIComponent(device.patientId)}`
                : "/clinical/biometrics",
        );
    };
    return (
        <>
            <hr className="border-border" />
            <div className="flex justify-end">
                <Button
                    variant="destructive-outline"
                    size="lg"
                    onClick={() => setOpen(true)}
                >
                    <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                    Unlink device
                </Button>
            </div>
            <ConfirmDialog
                open={open}
                onOpenChange={setOpen}
                tone="danger"
                title="Unlink biometric device?"
                description="Are you sure you want to unassign this device from this patient? The device will no longer be available for use during their visits."
                confirmLabel="Unlink"
                onConfirm={unlink}
            />
        </>
    );
}

function ThresholdCard({ now }: { now: Device }) {
    const queryClient = useQueryClient();
    const clash = useClash();
    const saving = useMutation(
        clinicalMutations.setInactivity(queryClient, now.id),
    );
    const [opened, setOpened] = React.useState(now.inactivityHours);

    const save = async (hours: number) => {
        const latest = await checkClash({
            read: () => clinicalApi.device(now.id),
            found: ({ device }) =>
                isUnlinked(device)
                    ? "reload"
                    : device.inactivityHours === opened
                      ? "none"
                      : "ask",
            ask: clash.ask,
            reload: fresh => {
                void showRecord(queryClient, "devices", now.id, fresh);
                setOpened(fresh.device.inactivityHours);
            },
        });
        if (!latest) return "kept";
        const result = await sendOnce(
            async () => {
                const saved = await saving.mutateAsync(hours);
                setOpened(saved.device.inactivityHours);
            },
            () => askAgain(queryClient, "devices"),
        );
        if (result === "saved")
            notify.success(
                "Threshold saved",
                `An alert is raised after ${plural(hours, "hour", "hours")} with no reading.`,
            );
        return result;
    };
    const { formik, changed } = useDeviceThresholdController({
        opened,
        onSave: save,
    });
    // Follow a newer limit until something is typed.
    if (!formik.dirty && !formik.isSubmitting && opened !== now.inactivityHours)
        setOpened(now.inactivityHours);

    const submit = (
        <SubmitButton formik={formik} size="lg">
            Save threshold
        </SubmitButton>
    );

    return (
        <SectionCard title="Inactivity alert settings">
            <Form formik={formik} className="flex flex-col gap-4">
                <TextField
                    label="Inactivity Alert Threshold"
                    inputMode="numeric"
                    suffix="hours"
                    required
                    field={formik.getFieldProps("hours")}
                    meta={formik.getFieldMeta("hours")}
                />
                <div className="flex justify-end">
                    {changed ? (
                        submit
                    ) : (
                        <DisabledReason reason={NO_CHANGES}>
                            {submit}
                        </DisabledReason>
                    )}
                </div>
            </Form>
            <ClashDialog {...clash.dialog} />
        </SectionCard>
    );
}
