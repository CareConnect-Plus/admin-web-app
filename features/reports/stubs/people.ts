/*
 * Placeholder people shown across the report stubs (spec 0014): carers,
 * supervisors and patients. Every value is a stub until the reporting
 * endpoints return them. Photos reuse the stub images in `public/stub/`.
 */

export type ReportPerson = {
    id: string;
    name: string;
    avatarUrl: string | null;
};

export type ReportCarer = ReportPerson & {
    /** The staff type shown under the name, such as Senior Carer. */
    staffType: string;
    /** The carer code, such as CR-01. */
    code: string;
};

export type ReportPatient = {
    id: string;
    name: string;
    /** The patient code shown under the name, such as PC-000128. */
    code: string;
    /** The care plan tier, such as Complex Care. */
    plan: "Complex Care" | "Standard Care";
};

export const CARERS = {
    sarah: {
        id: "c-01",
        name: "Sarah Eze",
        staffType: "Senior Carer",
        code: "CR-01",
        avatarUrl: "/stub/staff/sarah-eze.jpg",
    }, // STUB:
    esther: {
        id: "c-02",
        name: "Esther Taiwo",
        staffType: "Registered Nurse",
        code: "CR-02",
        avatarUrl: "/stub/staff/esther-taiwo.jpg",
    }, // STUB:
    sola: {
        id: "c-03",
        name: "Sola Akinwale",
        staffType: "Senior Carer",
        code: "CR-03",
        avatarUrl: "/stub/staff/sola-akinwale.jpg",
    }, // STUB:
    gbemi: {
        id: "c-04",
        name: "Gbemi Olatunde",
        staffType: "Junior Carer",
        code: "CR-04",
        avatarUrl: "/stub/avatars/carer-4.jpg",
    }, // STUB:
    nneka: {
        id: "c-05",
        name: "Nneka Obiora",
        staffType: "Registered Carer",
        code: "CR-05",
        avatarUrl: "/stub/staff/nneka-obiora.jpg",
    }, // STUB:
    solomon: {
        id: "c-06",
        name: "Solomon Adeyinka",
        staffType: "Care Assistant",
        code: "CR-06",
        avatarUrl: "/stub/avatars/carer-3.jpg",
    }, // STUB:
    mercy: {
        id: "c-07",
        name: "Mercy Asuquo",
        staffType: "Senior Carer",
        code: "CR-07",
        avatarUrl: "/stub/staff/mercy-asuquo.jpg",
    }, // STUB:
} satisfies Record<string, ReportCarer>;

export const SUPERVISORS = {
    emeka: { id: "s-01", name: "Emeka Okafor", avatarUrl: null }, // STUB:
    tobi: { id: "s-02", name: "Tobi Adewale", avatarUrl: null }, // STUB:
    ngoziA: { id: "s-03", name: "Ngozi Adichie", avatarUrl: null }, // STUB:
    favour: { id: "s-04", name: "Favour Nwobi", avatarUrl: null }, // STUB:
    grace: { id: "s-05", name: "Grace Okonkwo", avatarUrl: null }, // STUB:
    obinna: { id: "s-06", name: "Obinna Ejike", avatarUrl: null }, // STUB:
    ngoziN: {
        id: "s-07",
        name: "Ngozi Nwosu",
        avatarUrl: "/stub/avatars/carer-1.jpg",
    }, // STUB:
    oke: {
        id: "s-08",
        name: "Oke Tunde",
        avatarUrl: "/stub/avatars/carer-2.jpg",
    }, // STUB:
} satisfies Record<string, ReportPerson>;

export const PATIENTS = {
    amina: {
        id: "p-128",
        name: "Amina Okafor",
        code: "PC-000128",
        plan: "Complex Care",
    }, // STUB:
    oluwole: {
        id: "p-127",
        name: "Oluwole Adeyemi",
        code: "PC-000127",
        plan: "Standard Care",
    }, // STUB:
    grace: {
        id: "p-126",
        name: "Grace Eze",
        code: "PC-000126",
        plan: "Complex Care",
    }, // STUB:
    musa: {
        id: "p-125",
        name: "Musa Ibrahim",
        code: "PC-000125",
        plan: "Complex Care",
    }, // STUB:
    ngozi: {
        id: "p-124",
        name: "Ngozi Nwosu",
        code: "PC-000124",
        plan: "Standard Care",
    }, // STUB:
    chidi: {
        id: "p-123",
        name: "Chidi Nwankwo",
        code: "PC-000123",
        plan: "Complex Care",
    }, // STUB:
    halima: {
        id: "p-122",
        name: "Halima Bello",
        code: "PC-000122",
        plan: "Standard Care",
    }, // STUB:
} satisfies Record<string, ReportPatient>;
