import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

/* Shared by the clinical screen tests (spec 0011). */

export const CLINICAL_URL = "*/api/v1/admin/tenant/clinical";
/** 22 characters: enough for a decision note. */
export const NOTE = "Checked with the team.";

export const clinical = () => getMockStore().clinical;
export const incidentNow = (n: number) =>
    clinical().incidents.find(i => i.incident.reference === `INC-00${n}`)!;
export const doseNow = (n: number) =>
    clinical().doses.find(d => d.dose.visitRef === `VIS-00${n}`)!;

/** Every save the screen sends, as "POST /incidents/…/sign-off". */
export function recordSaves() {
    const saves: string[] = [];
    server.events.on("request:start", ({ request }) => {
        const path = new URL(request.url).pathname.split("/clinical")[1];
        if (request.method !== "GET" && path)
            saves.push(`${request.method} ${path}`);
    });
    return saves;
}

/** Every list or record the screen reads, as its path and query. */
export function recordReads() {
    const reads: string[] = [];
    server.events.on("request:start", ({ request }) => {
        const url = new URL(request.url);
        const path = url.pathname.split("/clinical")[1];
        if (request.method === "GET" && path) reads.push(path + url.search);
    });
    return reads;
}

/** Makes one endpoint answer with this failure from now on. */
export const failWith = (
    method: "get" | "post" | "put" | "patch" | "delete",
    path: string,
    status: number,
    error = "OOPS",
    message = "Server words",
) =>
    server.use(
        http[method](`${CLINICAL_URL}${path}`, () =>
            HttpResponse.json({ error, message }, { status }),
        ),
    );
/** The server may have saved, but its answer never arrives. */
export const loseAnswer = (method: "post" | "put", path: string) =>
    server.use(
        http[method](`${CLINICAL_URL}${path}`, () => HttpResponse.error()),
    );

/** Coming back to the browser tab asks for everything again. */
export const comeBack = () =>
    window.dispatchEvent(new Event("visibilitychange"));

export const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
/** The value beside a label on a detail card. */
export const valueOf = (label: string) =>
    screen.getAllByText(label, { selector: "dt" })[0].nextElementSibling;
