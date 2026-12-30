import type {
    MatrixCarer,
    StaffTypeId,
    Transcript,
} from "@/features/training/types";

/*
 * STUB: the training matrix until its endpoint exists (spec 0030). Names,
 * dates and counts follow the Figma (nodes 4458:37923 and 4458:38249): ten
 * carers, five of them compliant, five overdue courses across four carers.
 * To see the empty screen (node 4458:38052), render MatrixScreen with `[]`.
 */

/** STUB: when each course was last completed. */
const COMPLETED_ON: Record<string, string> = {
    "Manual Handling": "2026-04-12",
    "Safeguarding Adults": "2026-05-03",
    "Basic Life Support": "2026-03-19",
    "Infection Control": "2026-06-10",
    "Medication Mgmt": "2026-08-14",
    "Fire Safety": "2026-07-08",
    "Food Hygiene": "2026-07-21",
};

/** STUB: juniors take Food Hygiene, everyone else takes Medication Mgmt. */
const requiredFor = (type: StaffTypeId) => [
    "Manual Handling",
    "Safeguarding Adults",
    "Basic Life Support",
    "Infection Control",
    type === "junior-carer" ? "Food Hygiene" : "Medication Mgmt",
    "Fire Safety",
];

const nextYear = (day: string) =>
    `${Number(day.slice(0, 4)) + 1}${day.slice(4)}`;

/** STUB: one carer; every course they need is complete unless listed. */
function carer(
    fullName: string,
    staffType: StaffTypeId,
    overdue: string[] = [],
    expiring: string[] = [],
): MatrixCarer {
    const transcripts = requiredFor(staffType).map((course): Transcript => {
        if (overdue.includes(course))
            return {
                course,
                status: "OVERDUE",
                completedOn: null,
                dueOn: "2026-11-30",
            };
        if (expiring.includes(course))
            return {
                course,
                status: "EXPIRING",
                completedOn: "2026-01-20",
                dueOn: "2027-01-20",
            };
        const completedOn = COMPLETED_ON[course];
        return {
            course,
            status: "COMPLETED",
            completedOn,
            dueOn: nextYear(completedOn),
        };
    });
    const latest = transcripts
        .filter(t => t.status === "COMPLETED")
        .sort((a, b) => b.completedOn!.localeCompare(a.completedOn!))[0];
    const slug = fullName.toLowerCase().replace(" ", ".");
    return {
        id: slug.replace(".", "-"),
        fullName,
        email: `${slug}@brightcare.com`,
        staffType,
        transcripts,
        audit: [
            {
                title: `${latest.course} completed & verified`,
                by: null,
                at: latest.completedOn!,
            },
        ],
    };
}

// STUB: every carer below.
export const MATRIX_STUB: readonly MatrixCarer[] = [
    carer("Sola Akinwale", "senior-carer"),
    carer("Daniel Obi", "registered-nurse", ["Safeguarding Adults"]),
    carer("Sarah Eze", "junior-carer", ["Manual Handling", "Fire Safety"]),
    carer(
        "Mary Adekunle",
        "care-assistant",
        ["Manual Handling"],
        ["Fire Safety"],
    ),
    carer("Gbemi Olatunde", "senior-carer"),
    carer("Esther Taiwo", "registered-nurse"),
    carer("Nneka Obiora", "junior-carer", ["Basic Life Support"]),
    carer("Mercy Asuquo", "care-assistant"),
    carer("Chidi Okonkwo", "senior-carer", [], ["Infection Control"]),
    carer("Ola Rotimi", "registered-nurse"),
];
