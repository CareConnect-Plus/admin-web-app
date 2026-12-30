import * as React from "react";

import type {
    Assessment,
    Course,
    CourseInput,
    CourseStatus,
    Question,
} from "@/features/training/types";

/*
 * STUB: training courses until the endpoints exist (spec 0030). Values follow
 * the Figma (nodes 4458:38904, 4458:38630 and 4458:38209). Replace this module
 * with the queries and mutations. Every screen shares one store, so a change on
 * one shows on the others until the page reloads.
 *
 * To see the empty screen (node 4458:39009), start the store with `[]` below.
 */

const AUTHOR = "Gbemi Olatunde"; // STUB:

/** STUB: one single choice question; `right` is the index of its answer. */
function question(
    id: number,
    prompt: string,
    right: number,
    texts: string[],
): Question {
    const options = texts.map((text, index) => ({ id: `o${index}`, text }));
    return {
        id: `q${id}`,
        type: "SINGLE_CHOICE",
        prompt,
        options,
        correct: [options[right].id],
    };
}

// STUB: every question below.
// prettier-ignore
const QUESTIONS: Question[] = [
    question(1, "What should a carer do before attempting to move or lift a load?", 1, ["Lift the load immediately.", "Assess the task and plan how to move it safely.", "Ask another carer to lift it without assessing the task.", "Move the load as quickly as possible."]),
    question(2, "How should you position your feet when lifting?", 0, ["Apart, with one slightly forward.", "Close together.", "Crossed over.", "On tiptoe."]),
    question(3, "Where should a load be held while you carry it?", 2, ["At arm's length.", "Above your shoulders.", "Close to your body.", "On one hip."]),
    question(4, "When must a hoist sling be checked?", 1, ["Once a year.", "Before every use.", "Only when it looks worn.", "After every use."]),
    question(5, "How many trained carers does a mobile hoist transfer usually need?", 1, ["One.", "Two.", "Four.", "None."]),
    question(6, "What should you do first when helping a person to stand?", 0, ["Explain the move and get their consent.", "Pull them up by the arms.", "Lift them under the arms.", "Remove their footwear."]),
    question(7, "A person starts to fall while walking with you. What should you do?", 2, ["Catch their full weight.", "Hold on to their clothing.", "Guide them down safely if you can.", "Step away and call out."]),
    question(8, "Which document tells you how a person should be moved?", 3, ["The rota.", "The visitor log.", "The menu plan.", "Their moving and handling plan."]),
    question(9, "What should you do with faulty equipment?", 1, ["Use it carefully.", "Take it out of use and report it.", "Repair it yourself.", "Leave it for the next carer."]),
    question(10, "Which movement puts your back most at risk?", 0, ["Twisting while you lift.", "Bending your knees.", "Turning with your feet.", "Pushing a load at waist height."]),
];

const assessment = (title: string, count: number): Assessment => ({
    title,
    attempts: 3,
    questions: QUESTIONS.slice(0, count),
}); // STUB:

const video = (name: string, minutes: number, megabytes: number) => ({
    name,
    minutes,
    sizeBytes: megabytes * 1_000_000,
}); // STUB:

const pdf = (name: string, megabytes: number) => ({
    name,
    minutes: null,
    sizeBytes: megabytes * 1_000_000,
}); // STUB:

const EVERYONE: Course["staffTypes"] = [
    "junior-carer",
    "senior-carer",
    "registered-nurse",
    "care-assistant",
]; // STUB:

/** STUB: fills in what most rows share. */
function course(
    row: Pick<Course, "id" | "name" | "description"> & Partial<Course>,
): Course {
    const published = row.status !== "DRAFT";
    return {
        status: "ACTIVE",
        validityMonths: 12,
        staffTypes: EVERYONE,
        contentTypes: ["VIDEO", "DOCUMENT", "ASSESSMENT"],
        video: null,
        document: null,
        assessment: null,
        passMark: 80,
        assignedCarers: published ? 10 : 0,
        completionRate: published ? 0.8 : null,
        audit: [
            ...(published
                ? [
                      {
                          title: "Course published",
                          by: AUTHOR,
                          at: "2026-12-13T09:00:00+01:00",
                      },
                  ]
                : []),
            {
                title: "Course created",
                by: AUTHOR,
                at: "2026-12-12T09:00:00+01:00",
            },
        ],
        ...row,
    };
}

// STUB: the Figma's five courses, then three more to reach its total of 8.
// prettier-ignore
export const COURSES_STUB: readonly Course[] = [
    course({ id: "manual-handling", name: "Manual Handling", description: "Safe moving, lifting, hoist operation, and ergonomic care practices for vulnerable adults.", staffTypes: ["senior-carer", "registered-nurse"], passMark: 85, assignedCarers: 14, completionRate: 0.84, video: video("Manual Handling.mp4", 12, 145), document: pdf("MH Training Guide.pdf", 2.4), assessment: assessment("MH Knowledge Assessment", 10) }),
    course({ id: "safeguarding-adults", name: "Safeguarding Adults", description: "Recognizing signs of abuse, neglect, whistleblowing duties, and statutory escalation pathways.", contentTypes: ["VIDEO", "ASSESSMENT"], video: video("Safeguarding Adults.mp4", 18, 210), assessment: assessment("Safeguarding Assessment", 5) }),
    course({ id: "fire-safety", name: "Fire Safety", description: "Fire prevention, evacuation procedures, extinguisher types, and emergency warden duties.", contentTypes: ["VIDEO", "DOCUMENT"], video: video("Fire Safety.mp4", 9, 96), document: pdf("Evacuation Guide.pdf", 1.8) }),
    course({ id: "basic-life-support", name: "Basic Life Support", description: "Adult CPR protocols, AED defibrillator usage, choking response, and recovery position.", status: "DRAFT", staffTypes: ["senior-carer", "registered-nurse"], contentTypes: ["DOCUMENT", "ASSESSMENT"], passMark: 90, document: pdf("BLS Handbook.pdf", 3.1), assessment: assessment("BLS Assessment", 4) }),
    course({ id: "end-of-life-care", name: "End of Life & Palliative Care", description: "Compassionate symptom management, advance care planning, and family bereavement support.", status: "ARCHIVED", passMark: 85, video: video("End of Life Care.mp4", 24, 260), document: pdf("Palliative Care Guide.pdf", 4.2), assessment: assessment("Palliative Care Assessment", 6) }),
    course({ id: "infection-control", name: "Infection Control", description: "Hand hygiene, protective equipment, waste handling, and outbreak response in the home.", contentTypes: ["VIDEO", "ASSESSMENT"], video: video("Infection Control.mp4", 11, 120), assessment: assessment("Infection Control Assessment", 5) }),
    course({ id: "medication-management", name: "Medication Mgmt", description: "Safe administration, recording, storage, and error reporting for prescribed medication.", staffTypes: ["senior-carer", "registered-nurse", "care-assistant"], passMark: 90, video: video("Medication Management.mp4", 16, 180), document: pdf("Medication Policy.pdf", 2.9), assessment: assessment("Medication Assessment", 8) }),
    course({ id: "food-hygiene", name: "Food Hygiene", description: "Safe food storage, preparation, allergens, and supporting people with special diets.", staffTypes: ["junior-carer"], contentTypes: ["DOCUMENT", "ASSESSMENT"], document: pdf("Food Hygiene Guide.pdf", 1.5), assessment: assessment("Food Hygiene Assessment", 5) }),
];

let store: readonly Course[] = COURSES_STUB; // STUB: or []
const listeners = new Set<() => void>(); // STUB:

/** STUB: replaces every course. Tests use it to start clean. */
export function setCoursesStub(next: readonly Course[]) {
    store = next;
    listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
};

/** STUB: every course now. The hook and the tests read it. */
export const readCoursesStub = () => store;

/** STUB: becomes the course list query, and the detail query for one course. */
export function useCoursesStub() {
    return React.useSyncExternalStore(
        subscribe,
        readCoursesStub,
        readCoursesStub,
    );
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** STUB: becomes the create course mutation. */
export async function createCourseStub(
    input: CourseInput,
    status: "ACTIVE" | "DRAFT",
    by: string,
) {
    await wait(500);
    const at = new Date().toISOString();
    const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    setCoursesStub([
        {
            ...input,
            id: `${slug}-${store.length + 1}`,
            status,
            assignedCarers: 0,
            completionRate: null,
            audit: [
                ...(status === "ACTIVE"
                    ? [{ title: "Course published", by, at }]
                    : []),
                { title: "Course created", by, at },
            ],
        },
        ...store,
    ]);
}

/** STUB: becomes the edit course mutation. `status` publishes a draft. */
export async function updateCourseStub(
    id: string,
    input: CourseInput,
    status: CourseStatus,
    by: string,
) {
    await wait(500);
    const at = new Date().toISOString();
    setCoursesStub(
        store.map(item =>
            item.id === id
                ? {
                      ...item,
                      ...input,
                      status,
                      audit: [
                          {
                              title:
                                  item.status === "DRAFT" && status === "ACTIVE"
                                      ? "Course published"
                                      : "Course updated",
                              by,
                              at,
                          },
                          ...item.audit,
                      ],
                  }
                : item,
        ),
    );
}

/** STUB: becomes the publish, archive and restore mutations. */
export async function setCourseStatusStub(
    id: string,
    status: CourseStatus,
    title: string,
    by: string,
) {
    await wait(500);
    const at = new Date().toISOString();
    setCoursesStub(
        store.map(item =>
            item.id === id
                ? { ...item, status, audit: [{ title, by, at }, ...item.audit] }
                : item,
        ),
    );
}
