/*
 * The people the safeguarding stubs name, until their endpoints exist (spec
 * 0015). Every value is a stub.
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

/** The signed in clinician the stubbed actions are recorded against. */
export const CLINICAL_MANAGER: ClinicalPerson = {
    name: "Dr Helen Adeyemi",
    role: "Clinical Manager",
    avatarUrl: null,
}; // STUB: becomes the signed in admin

/** "Amina Okafor · PC-000128", as on every clinical detail. */
export const patientLabel = (p: ClinicalPatient) => `${p.name} · ${p.code}`;
