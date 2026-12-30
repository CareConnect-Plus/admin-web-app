import {
    ageOf,
    formatPhone,
    fullName,
    GENDERS,
    maskNin,
    PATIENT_STATUS,
} from "@/features/patients/patientLabels";
import type { Patient } from "@/features/patients/types";
import { downloadCsv } from "@/lib/csv";
import { formatDate } from "@/lib/format";
import { notify } from "@/lib/notify";

/** STUB: a CSV of what the page holds, until the export endpoint exists. */
export function exportPatientRecord(patient: Patient) {
    const plan = patient.carePlans.find(item => item.status === "APPROVED");
    const list = (items: { name: string }[]) =>
        items.map(item => item.name).join(", ");
    const rows: [string, string | number][] = [
        ["Full name", fullName(patient)],
        ["Patient ID", patient.code],
        ["Status", PATIENT_STATUS[patient.status].label],
        ["Date of birth", formatDate(patient.birthDate)],
        ["Age", ageOf(patient.birthDate)],
        ["Gender", GENDERS[patient.gender]],
        ["Email address", patient.email],
        ["Phone number", formatPhone(patient.phone)],
        ["NIN", maskNin(patient.nin)],
        ["Home address", patient.address],
        [
            "Emergency contact",
            `${patient.contact.name}, ${patient.contact.relationship}, ${formatPhone(patient.contact.phone)}`,
        ],
        ["Assigned supervisor", patient.supervisor.name],
        ["Registered", formatDate(patient.registeredAt)],
        ["Current care plan", plan ? `Version ${plan.version}` : "None"],
        ["Diagnoses", list(patient.health.diagnoses)],
        ["Medications", list(patient.health.medications)],
        ["Allergies", list(patient.health.allergies)],
    ];
    downloadCsv(
        `patient-${patient.code}.csv`,
        [
            { header: "Field", value: row => row[0] },
            { header: "Value", value: row => row[1] },
        ],
        rows,
    );
    notify.success(
        "Patient record exported",
        "Check your downloads folder for the CSV file.",
    );
}
