/*
 * Placeholder BLE biometric devices and the patients they are linked to. No
 * endpoint serves these yet, so every value is a stub (spec 0011).
 */

import {
    CLINICAL_PATIENTS,
    type ClinicalPatient,
    type ClinicalPerson,
} from "@/features/clinical/stubs/people";

export type DeviceType =
    "BLOOD_PRESSURE" | "GLUCOSE" | "PULSE_OXIMETER" | "THERMOMETER";

export type ConnectionStatus = "CONNECTED" | "DISCONNECTED";
export type ConsentStatus = "GRANTED" | "WITHDRAWN";

/** Each supported type, its label, and the ID prefix its devices carry. */
export const DEVICE_TYPES: Record<
    DeviceType,
    { label: string; name: string; prefix: string }
> = {
    BLOOD_PRESSURE: {
        label: "Blood Pressure Monitor",
        name: "Blood pressure monitor",
        prefix: "BP",
    },
    GLUCOSE: { label: "Glucose Reader", name: "Glucose reader", prefix: "GLU" },
    PULSE_OXIMETER: {
        label: "Pulse Oximeter",
        name: "Pulse oximeter",
        prefix: "OX",
    },
    THERMOMETER: { label: "Thermometer", name: "Thermometer", prefix: "TMP" },
}; // ASSUMED: the supported types and ID prefixes

/** ASSUMED: the inactivity alert threshold range, in hours. */
export const INACTIVITY_HOURS = { min: 1, max: 168, default: 24 };

export type DeviceHistory = { title: string; detail: string; at: string };

export type BiometricDevice = {
    deviceId: string;
    type: DeviceType;
    patient: ClinicalPatient;
    connection: ConnectionStatus;
    paired: boolean;
    lastReadingAt: string | null;
    /** The active alert, such as "Connectivity lost", or null. */
    alert: string | null;
    /** When the inactivity alert was raised, if it was. */
    alertRaisedAt: string | null;
    inactivityHours: number;
    linkedBy: ClinicalPerson;
    linkedAt: string;
    /** Newest first. */
    history: DeviceHistory[];
};

const LINKED_BY: ClinicalPerson = {
    name: "Amara Okafor",
    role: "Clinical Manager",
    avatarUrl: null,
}; // STUB:

/** Consent each patient gave to device data collection. */
export const PATIENT_CONSENT: Record<string, ConsentStatus> = {
    "pc-128": "GRANTED", // STUB:
    "pc-127": "WITHDRAWN", // STUB:
    "pc-126": "GRANTED", // STUB:
    "pc-125": "GRANTED", // STUB:
    "pc-124": "GRANTED", // STUB:
    "pc-123": "GRANTED", // STUB:
    "pc-122": "GRANTED", // STUB:
    "pc-121": "GRANTED", // STUB:
};

type Seed = [
    deviceId: string,
    type: DeviceType,
    patient: number,
    connection: ConnectionStatus,
    lastReadingAt: string,
];

const SEEDS: Seed[] = [
    ["BP-00124", "BLOOD_PRESSURE", 4, "CONNECTED", "2026-10-28T10:32:00+01:00"], // STUB:
    ["GLU-42817", "GLUCOSE", 4, "CONNECTED", "2026-10-28T08:12:00+01:00"], // STUB:
    [
        "OX-73042",
        "PULSE_OXIMETER",
        4,
        "DISCONNECTED",
        "2026-10-26T08:06:00+01:00",
    ], // STUB:
    ["BP-00131", "BLOOD_PRESSURE", 0, "CONNECTED", "2026-10-28T09:50:00+01:00"], // STUB:
    [
        "OX-73055",
        "PULSE_OXIMETER",
        1,
        "DISCONNECTED",
        "2026-10-27T11:40:00+01:00",
    ], // STUB:
    ["GLU-42830", "GLUCOSE", 1, "DISCONNECTED", "2026-10-27T11:35:00+01:00"], // STUB:
];

const LINKED_AT = "2026-10-24T09:18:00+01:00"; // STUB:

export const DEVICES_STUB: BiometricDevice[] = SEEDS.map(
    ([deviceId, type, patient, connection, lastReadingAt]) => {
        const p = CLINICAL_PATIENTS[patient];
        const withdrawn = PATIENT_CONSENT[p.id] === "WITHDRAWN";
        const history: DeviceHistory[] = [
            {
                title: `${DEVICE_TYPES[type].name} linked · ${deviceId}`,
                detail: `${LINKED_BY.name} · ${LINKED_BY.role}`,
                at: LINKED_AT,
            },
        ];
        if (withdrawn) {
            history.unshift({
                title: "Data collection suspended for 2 devices",
                detail: "Consent withdrawal · System",
                at: "2026-10-28T11:42:00+01:00",
            }); // STUB:
        }
        const offline = connection === "DISCONNECTED";
        return {
            deviceId,
            type,
            patient: p,
            connection,
            paired: true,
            lastReadingAt,
            alert: offline ? "Connectivity lost" : null,
            alertRaisedAt: offline
                ? new Date(
                      new Date(lastReadingAt).getTime() + 24 * 3_600_000,
                  ).toISOString()
                : null,
            inactivityHours: INACTIVITY_HOURS.default,
            linkedBy: LINKED_BY,
            linkedAt: LINKED_AT,
            history,
        };
    },
);

export const findDevice = (deviceId: string) =>
    DEVICES_STUB.find(d => d.deviceId === deviceId);

export const devicesFor = (patientId: string) =>
    DEVICES_STUB.filter(d => d.patient.id === patientId);

/** "OX-73042" fits Pulse oximeter; "PO-32190" does not. Spaces are ignored. */
export const normaliseDeviceId = (text: string) =>
    text.replace(/\s+/g, "").toUpperCase();

export const deviceIdFits = (type: DeviceType, text: string) =>
    new RegExp(`^${DEVICE_TYPES[type].prefix}-\\d{3,6}$`).test(
        normaliseDeviceId(text),
    );

export { LINKED_BY as DEVICE_LINKER };
