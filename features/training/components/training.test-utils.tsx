import axe from "axe-core";

import { moduleApi } from "@/lib/test/moduleApi";
import { mockCourseId } from "@/mocks/fixtures/training";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

/* Shared by the training screen tests (spec 0030). */

export const { recordSaves, recordReads, failWith, loseAnswer } =
    moduleApi("/training");

export const training = () => getMockStore().training;
export const courseNow = (n: number) =>
    training().courses.find(({ id }) => id === mockCourseId(n))!;

/** The JSON of every save sent, in order. */
export function recordBodies<Body>() {
    const bodies: Body[] = [];
    server.events.on("request:start", async ({ request }) => {
        if (request.method !== "GET" && request.url.includes("/training/"))
            bodies.push((await request.clone().json()) as Body);
    });
    return bodies;
}

/**
 * The accessibility problems axe finds on the page, as "rule: element". Contrast
 * needs real layout, so `scripts/check-contrast.mjs` covers it; `region` needs
 * the app shell's landmarks, which these tests leave out.
 */
export async function a11yProblems() {
    const { violations } = await axe.run(document.body, {
        rules: {
            "color-contrast": { enabled: false },
            region: { enabled: false },
        },
    });
    return violations.flatMap(rule =>
        rule.nodes.map(node => `${rule.id}: ${node.html.slice(0, 200)}`),
    );
}
