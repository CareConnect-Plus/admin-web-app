import { screen } from "@testing-library/react";

import { moduleApi } from "@/lib/test/moduleApi";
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

export const { recordSaves, recordReads, failWith, loseAnswer } =
    moduleApi("/clinical");

/** Coming back to the browser tab asks for everything again. */
export const comeBack = () =>
    window.dispatchEvent(new Event("visibilitychange"));

export const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
/** The value beside a label on a detail card. */
export const valueOf = (label: string) =>
    screen.getAllByText(label, { selector: "dt" })[0].nextElementSibling;
