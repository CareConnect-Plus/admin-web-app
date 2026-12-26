/*
 * Placeholder people shown across the clinical stubs: patients, the carers
 * who record visits, and the clinicians who review. Every value is a stub
 * (spec 0011). Avatars reuse the dashboard's stub photos.
 */

export type ClinicalPatient = {
    id: string;
    name: string;
    /** The patient code shown under the name, such as PC-000128. */
    code: string;
};

export type ClinicalPerson = {
    name: string;
    role: string;
    avatarUrl: string | null;
};

export const CLINICAL_PATIENTS: ClinicalPatient[] = [
    { id: "pc-128", name: "Amina Okafor", code: "PC-000128" }, // STUB:
    { id: "pc-127", name: "Oluwole Adeyemi", code: "PC-000127" }, // STUB:
    { id: "pc-126", name: "Grace Eze", code: "PC-000126" }, // STUB:
    { id: "pc-125", name: "Musa Ibrahim", code: "PC-000125" }, // STUB:
    { id: "pc-124", name: "Ngozi Nwosu", code: "PC-000124" }, // STUB:
    { id: "pc-123", name: "Sola Aderomoye", code: "PC-000123" }, // STUB:
    { id: "pc-122", name: "Akin Oluwole", code: "PC-000122" }, // STUB:
    { id: "pc-121", name: "Sarah Johnson", code: "PC-000121" }, // STUB:
];

export const findClinicalPatient = (id: string) =>
    CLINICAL_PATIENTS.find(p => p.id === id);

export const CARERS: ClinicalPerson[] = [
    {
        name: "Sarah Eze",
        role: "Carer",
        avatarUrl: "/stub/avatars/carer-1.jpg",
    }, // STUB:
    {
        name: "Esther Taiwo",
        role: "Carer",
        avatarUrl: "/stub/avatars/carer-2.jpg",
    }, // STUB:
    {
        name: "Sola Akinwale",
        role: "Carer",
        avatarUrl: "/stub/avatars/carer-3.jpg",
    }, // STUB:
    {
        name: "Gbemi Olatunde",
        role: "Carer",
        avatarUrl: "/stub/avatars/carer-4.jpg",
    }, // STUB:
    { name: "Grace Okonkwo", role: "Carer", avatarUrl: null }, // STUB:
    { name: "Janet Adewale", role: "Carer", avatarUrl: null }, // STUB:
];

/** The signed in clinician the stubbed actions are recorded against. */
export const CLINICAL_MANAGER: ClinicalPerson = {
    name: "Dr Helen Adeyemi",
    role: "Clinical Manager",
    avatarUrl: null,
}; // STUB: becomes the signed in admin

/** "Amina Okafor · PC-000128", as on every clinical detail. */
export const patientLabel = (p: ClinicalPatient) => `${p.name} · ${p.code}`;
