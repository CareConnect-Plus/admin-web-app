import { CARERS } from "@/features/clinical/stubs/people";
import type { Person } from "@/features/patients/types";

/* STUB: the people patient records point at, until the staff list has an endpoint (spec 0031). */

const supervisor = (name: string, avatarUrl: string | null): Person => ({
    name,
    role: "Supervisor",
    avatarUrl,
}); // STUB:

export const KEMI = supervisor(
    "Kemi Olusanya",
    "/stub/staff/kemi-olusanya.jpg",
); // STUB:

export const SUPERVISORS: Person[] = [
    KEMI,
    supervisor("Sarah Eze", "/stub/staff/sarah-eze.jpg"),
    supervisor("Esther Taiwo", "/stub/staff/esther-taiwo.jpg"),
    supervisor("Sola Akinwale", "/stub/staff/sola-akinwale.jpg"),
    supervisor("Gbemi Olatunde", "/stub/avatars/carer-4.jpg"),
    supervisor("Nneka Obiora", "/stub/staff/nneka-obiora.jpg"),
]; // STUB:

/** STUB: becomes the carers whose training fits the plan. */
export const ELIGIBLE_CARERS: Person[] = CARERS;

export const DR_IFEOMA: Person = {
    name: "Dr Ifeoma Eze",
    role: "Clinical Manager",
    avatarUrl: null,
}; // STUB:
export const SARAH_YUSUF: Person = {
    name: "Sarah Yusuf",
    role: "Operations Manager",
    avatarUrl: null,
}; // STUB:
export const REGINA: Person = {
    name: "Regina Nwosu",
    role: "Supervisor",
    avatarUrl: null,
}; // STUB:

export const findPerson = (people: readonly Person[], name: string | null) =>
    people.find(person => person.name === name);
