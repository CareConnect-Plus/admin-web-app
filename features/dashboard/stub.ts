/*
 * Placeholder figures for the operational dashboard. No endpoint serves any of
 * this yet, so every value below is a stub. Replace this file with typed calls
 * in `features/dashboard/api/` (spec 0006) once the backend lands.
 */

export type ActiveVisitRow = {
    id: string;
    visitCode: string;
    patientName: string;
    patientCode: string;
    /** When the visit started (ISO). */
    date: string;
    /** Minutes on site so far; null until the carer checks in. */
    durationMinutes: number | null;
    scheduledStart: string;
    scheduledEnd: string;
    carer: { name: string; avatarUrl: string | null };
    status: "ACTIVE";
};

export type DashboardOverview = {
    activeVisits: number;
    visitsCompleted: number;
    scheduledVisits: number;
    actualVisits: number;
    incidentsRaised: number;
    patientsWithoutVisitToday: number;
    visitCap: {
        used: number;
        limit: number;
        planName: string;
        cycleStart: string;
        cycleEnd: string;
    };
    carers: { onShift: number; offShift: number };
};

export const DASHBOARD_OVERVIEW_STUB: DashboardOverview = {
    activeVisits: 18, // STUB:
    visitsCompleted: 65, // STUB:
    scheduledVisits: 96, // STUB:
    actualVisits: 83, // STUB:
    incidentsRaised: 3, // STUB:
    patientsWithoutVisitToday: 4, // STUB:
    visitCap: {
        used: 1200, // STUB:
        limit: 1500, // STUB:
        planName: "Enterprise", // STUB:
        cycleStart: "2026-12-01T00:00:00+01:00", // STUB:
        cycleEnd: "2026-12-31T00:00:00+01:00", // STUB:
    },
    carers: { onShift: 24, offShift: 14 }, // STUB:
};

type Seed = [
    patient: string,
    date: string,
    duration: number | null,
    start: string,
    carer: string,
    avatar: string | null,
];

// STUB: sample visits, styled on the Figma rows.
const SEEDS: Seed[] = [
    ["Amina Okafor", "2026-11-27", 65, "08:00", "Sarah Eze", "carer-1"], // STUB:
    ["Oluwole Adeyemi", "2026-11-25", 60, "10:00", "Esther Taiwo", "carer-2"], // STUB:
    ["Grace Eze", "2026-11-11", null, "08:00", "Sola Akinwale", "carer-3"], // STUB:
    ["Musa Ibrahim", "2026-10-28", null, "10:00", "Gbemi Olatunde", "carer-4"], // STUB:
    ["Ngozi Nwosu", "2026-10-28", 70, "10:00", "Gbemi Olatunde", "carer-4"], // STUB:
    ["Chidi Obi", "2026-10-27", 45, "09:00", "Sarah Eze", "carer-1"], // STUB:
    ["Halima Bello", "2026-10-26", 90, "11:00", "Esther Taiwo", "carer-2"], // STUB:
    ["Tunde Bakare", "2026-10-25", null, "13:00", "Kemi Adebayo", null], // STUB:
    ["Fatima Yusuf", "2026-10-24", 55, "08:30", "Sola Akinwale", "carer-3"], // STUB:
    ["Emeka Nnaji", "2026-10-23", 60, "14:00", "Gbemi Olatunde", "carer-4"], // STUB:
    ["Bisi Ogunleye", "2026-10-22", 75, "09:30", "Sarah Eze", "carer-1"], // STUB:
    ["Ifeanyi Okeke", "2026-10-21", 40, "15:00", "Kemi Adebayo", null], // STUB:
    ["Zainab Aliyu", "2026-10-20", null, "10:00", "Esther Taiwo", "carer-2"], // STUB:
    ["Segun Afolabi", "2026-10-19", 65, "08:00", "Sola Akinwale", "carer-3"], // STUB:
    ["Adaeze Umeh", "2026-10-18", 50, "12:00", "Gbemi Olatunde", "carer-4"], // STUB:
    ["Kunle Martins", "2026-10-17", 60, "16:00", "Sarah Eze", "carer-1"], // STUB:
    ["Hauwa Danjuma", "2026-10-16", 85, "09:00", "Esther Taiwo", "carer-2"], // STUB:
    ["Obinna Eze", "2026-10-15", 30, "11:30", "Kemi Adebayo", null], // STUB:
];

function lagos(date: string, time: string, addMinutes = 0) {
    const at = new Date(`${date}T${time}:00+01:00`);
    return new Date(at.getTime() + addMinutes * 60_000).toISOString();
}

export const ACTIVE_VISITS_STUB: ActiveVisitRow[] = SEEDS.map(
    ([patient, date, duration, start, carer, avatar], index) => {
        const number = 124 - index;
        return {
            id: `visit-${number}`,
            visitCode: `VIS-${String(number).padStart(5, "0")}`,
            patientName: patient,
            patientCode: `PC-${String(number + 4).padStart(6, "0")}`,
            date: lagos(date, start),
            durationMinutes: duration,
            scheduledStart: lagos(date, start),
            scheduledEnd: lagos(date, start, 60),
            carer: {
                name: carer,
                avatarUrl: avatar ? `/stub/avatars/${avatar}.jpg` : null,
            },
            status: "ACTIVE",
        };
    },
);
