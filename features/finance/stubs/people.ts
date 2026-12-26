/*
 * Placeholder people shown across the finance stubs: carers on settlements
 * and payouts, and the admins who created or changed records. Every value is
 * a stub (spec 0010). Avatars reuse the dashboard's stub photos.
 */

export type StaffPerson = {
    name: string;
    role: string;
    avatarUrl: string | null;
};

export const STAFF_PEOPLE: StaffPerson[] = [
    {
        name: "Sarah Eze",
        role: "Junior Carer",
        avatarUrl: "/stub/avatars/carer-1.jpg",
    }, // STUB:
    {
        name: "Esther Taiwo",
        role: "Specialist Nurse",
        avatarUrl: "/stub/avatars/carer-2.jpg",
    }, // STUB:
    {
        name: "Sola Akinwale",
        role: "Senior Carer",
        avatarUrl: "/stub/avatars/carer-3.jpg",
    }, // STUB:
    {
        name: "Gbemi Olatunde",
        role: "Registered Nurse",
        avatarUrl: "/stub/avatars/carer-4.jpg",
    }, // STUB:
    { name: "Nneka Obiora", role: "Senior Carer", avatarUrl: null }, // STUB:
    { name: "Ifeanyi Okafor", role: "Junior Carer", avatarUrl: null }, // STUB:
];

export type Patient = {
    id: string;
    name: string;
    /** The patient code shown under the name, such as PC-000128. */
    code: string;
    email: string;
    familyContact: { name: string; email: string };
};

export const PATIENTS: Patient[] = [
    {
        id: "p-128",
        name: "Amina Okafor",
        code: "PC-000128",
        email: "amina.okafor@gmail.com",
        familyContact: {
            name: "Helen Okafor",
            email: "helen.okafor@gmail.com",
        },
    }, // STUB:
    {
        id: "p-127",
        name: "Oluwole Adeyemi",
        code: "PC-000127",
        email: "oluwole.adeyemi@gmail.com",
        familyContact: {
            name: "Tolu Adeyemi",
            email: "tolu.adeyemi@gmail.com",
        },
    }, // STUB:
    {
        id: "p-126",
        name: "Grace Eze",
        code: "PC-000126",
        email: "grace.eze@gmail.com",
        familyContact: { name: "Chika Eze", email: "chika.eze@gmail.com" },
    }, // STUB:
    {
        id: "p-125",
        name: "Musa Ibrahim",
        code: "PC-000125",
        email: "musa.ibrahim@gmail.com",
        familyContact: {
            name: "Aisha Ibrahim",
            email: "aisha.ibrahim@gmail.com",
        },
    }, // STUB:
    {
        id: "p-124",
        name: "Ngozi Nwosu",
        code: "PC-000124",
        email: "ngozi.nwosu@gmail.com",
        familyContact: {
            name: "Nwosu Okafor",
            email: "nwosu.okafor@gmail.com",
        },
    }, // STUB:
];

/** The admin signed in on the stubs: who "generated" or "billed" a record. */
export const FINANCE_ADMIN = {
    name: "Gbemi Olatunde", // STUB:
    role: "Finance Manager", // STUB:
    email: "gbemi.olatunde@careconnect.com", // STUB:
};
