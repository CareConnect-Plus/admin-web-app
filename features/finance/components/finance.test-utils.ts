import type { UserEvent } from "@testing-library/user-event";
import { screen, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";

import { downloadCsv, toCsv } from "@/lib/csv";
import { moduleApi } from "@/lib/test/moduleApi";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

/* Shared by the finance screen tests (spec 0010). */

/** Long enough for any reason or note. */
export const REASON_TEXT = "Checked with the bank.";

export const finance = () => getMockStore().finance;

export const { recordSaves, recordReads, failWith, loseAnswer } =
    moduleApi("/finance");

/** The JSON of every save whose address has this text in it, in order. */
export function recordBodies<Body>(path: string) {
    const bodies: Body[] = [];
    server.events.on("request:start", async ({ request }) => {
        if (request.method !== "GET" && request.url.includes(path))
            bodies.push((await request.clone().json()) as Body);
    });
    return bodies;
}

/** Coming back to the browser tab asks for everything again. */
export const comeBack = () =>
    window.dispatchEvent(new Event("visibilitychange"));

/** Opens a date field and picks today. */
export async function pickToday(user: UserEvent, label: RegExp) {
    await user.click(screen.getByLabelText(label));
    const today = await waitFor(() => {
        const cell = document.querySelector("[data-today] button");
        if (!cell) throw new Error("The calendar is not open");
        return cell;
    });
    await user.click(today);
}

export const isBlocked = (control: HTMLElement) =>
    expect(control).toHaveAttribute("aria-disabled", "true");

/** The name and lines of the last CSV made here. Mock `downloadCsv` first. */
export function lastCsv() {
    const [filename, columns, rows] = vi.mocked(downloadCsv).mock.lastCall!;
    return { filename, lines: toCsv(columns, rows).split("\r\n") };
}
