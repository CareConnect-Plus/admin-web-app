"use client";

import * as React from "react";
import { notFound, useRouter } from "next/navigation";
import { Trash2Icon } from "lucide-react";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    ToneText,
    clinicalBreadcrumb,
    wait,
} from "@/features/clinical/components/ClinicalBits";
import {
    CONNECTION_STATUS,
    CONSENT_STATUS,
} from "@/features/clinical/components/clinicalStatus";
import { useDeviceThresholdController } from "@/features/clinical/hooks/useDeviceThresholdController";
import {
    DEVICE_TYPES,
    PATIENT_CONSENT,
    findDevice,
    type BiometricDevice,
} from "@/features/clinical/stubs/devices";
import { patientLabel } from "@/features/clinical/stubs/people";
import { NotYet, StatusBadge } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { formatDateTime } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = clinicalBreadcrumb(
    { label: "Biometric devices", href: "/clinical/biometrics" },
    "Biometric device detail",
);

/**
 * One linked BLE device (spec 0011): its health, the inactivity alert
 * threshold, and the patient association, which can be unlinked. UI only.
 */
export function DeviceDetailScreen({ deviceId }: { deviceId: string }) {
    const initial = findDevice(deviceId); // STUB: becomes the device query
    if (!initial) notFound();
    return <DeviceDetail initial={initial} />;
}

function DeviceDetail({ initial }: { initial: BiometricDevice }) {
    const router = useRouter();
    // STUB: the server's record after each action, kept locally.
    const [device, setDevice] = React.useState(initial);
    const [unlinkOpen, setUnlinkOpen] = React.useState(false);
    const type = DEVICE_TYPES[device.type];
    const consent = PATIENT_CONSENT[device.patient.id];
    const connection = CONNECTION_STATUS[device.connection];

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={type.name}
                titleAddon={
                    <StatusBadge
                        status={device.connection}
                        styles={CONNECTION_STATUS}
                    />
                }
                description="Review device health and manage this patient association."
                breadcrumb={BREADCRUMB}
            />

            {device.alertRaisedAt && (
                <Alert tone="warning" title="Inactivity threshold reached">
                    {`No reading within ${device.inactivityHours} hours · Alert raised ${formatDateTime(device.alertRaisedAt)}.`}
                </Alert>
            )}

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Device details">
                        <DetailGrid
                            columns={2}
                            items={[
                                { label: "Device type", value: type.label },
                                { label: "Device ID", value: device.deviceId },
                                {
                                    label: "Connection status",
                                    value: connection.label,
                                },
                                {
                                    label: "BLE pairing status",
                                    value: device.paired
                                        ? "Paired"
                                        : "Not paired",
                                },
                                {
                                    label: "Last successful reading",
                                    value: device.lastReadingAt ? (
                                        formatDateTime(device.lastReadingAt)
                                    ) : (
                                        <NotYet label="No reading yet" />
                                    ),
                                },
                            ]}
                        />
                    </SectionCard>

                    <ThresholdCard
                        hours={device.inactivityHours}
                        onSave={async hours => {
                            await wait(500); // STUB: becomes the threshold mutation
                            setDevice(current => ({
                                ...current,
                                inactivityHours: hours,
                            }));
                            notify.success(
                                "Threshold saved",
                                `An alert is raised after ${hours} hours with no reading.`,
                            );
                        }}
                    />
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Patient association">
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Patient",
                                    value: patientLabel(device.patient),
                                },
                                {
                                    label: "Device/Data Integration Consent",
                                    value: consent && (
                                        <ToneText
                                            tone={CONSENT_STATUS[consent].tone}
                                        >
                                            {CONSENT_STATUS[consent].label}
                                        </ToneText>
                                    ),
                                },
                                {
                                    label: "Linked by",
                                    value: `${device.linkedBy.name} · ${device.linkedBy.role}`,
                                },
                                {
                                    label: "Linked on",
                                    value: formatDateTime(device.linkedAt),
                                },
                            ]}
                        />
                        <Can permission="CLINICAL_MANAGEMENT.write">
                            <hr className="border-border" />
                            <div className="flex justify-end">
                                <Button
                                    variant="destructive-outline"
                                    size="lg"
                                    onClick={() => setUnlinkOpen(true)}
                                >
                                    <Trash2Icon
                                        data-icon="inline-start"
                                        aria-hidden="true"
                                    />
                                    Unlink device
                                </Button>
                            </div>
                        </Can>
                    </SectionCard>

                    <SectionCard title="Association history">
                        <ol className="flex flex-col gap-4">
                            {device.history.map(item => (
                                <li
                                    key={`${item.title}-${item.at}`}
                                    className="flex flex-col gap-0.5 text-sm"
                                >
                                    <span className="text-foreground font-semibold">
                                        {item.title}
                                    </span>
                                    <span className="text-subtle-foreground">
                                        {item.detail}
                                    </span>
                                    <span className="text-muted-foreground pt-1.5">
                                        {formatDateTime(item.at)}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </SectionCard>
                </div>
            </div>

            <ConfirmDialog
                open={unlinkOpen}
                onOpenChange={setUnlinkOpen}
                tone="danger"
                title="Unlink biometric device?"
                description="Are you sure you want to unassign this device from this patient? The device will no longer be available for use during their visits."
                confirmLabel="Unlink"
                onConfirm={async () => {
                    await wait(600); // STUB: becomes the unlink device mutation
                    notify.success(
                        "Device unlinked successfully",
                        "The biometric device has been successfully unassigned from the patient.",
                    );
                    router.push(
                        `/clinical/biometrics?patient=${encodeURIComponent(device.patient.id)}`,
                    );
                }}
            />
        </div>
    );
}

function ThresholdCard({
    hours,
    onSave,
}: {
    hours: number;
    onSave: (hours: number) => Promise<void>;
}) {
    const { formik, isLoading, changed } = useDeviceThresholdController({
        hours,
        onSave,
    });

    const submit = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            size="lg"
            ariaDisabled={!changed}
        >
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
                <Can permission="CLINICAL_MANAGEMENT.write">
                    <div className="flex justify-end">
                        {changed ? (
                            submit
                        ) : (
                            <DisabledReason reason="No changes yet">
                                {submit}
                            </DisabledReason>
                        )}
                    </div>
                </Can>
            </Form>
        </SectionCard>
    );
}
