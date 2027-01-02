import { afterEach, describe, expect, it, vi } from "vitest";

import { readRows, readSummary } from "./careFields";

// covers: spec 0014 (a figure the server did not send is never shown as 0)

describe("readSummary", () => {
    it("keeps what was sent, null included, and names what was not", () => {
        expect(
            readSummary("visits", { scheduled: 4, completed: 0, missed: null }),
        ).toEqual({
            value: {
                scheduled: 4,
                completed: 0,
                missed: null,
                onTimePercent: null,
            },
            absent: ["On-time arrival rate"],
        });
    });

    it("counts a value of the wrong kind as not sent", () => {
        const { value, absent } = readSummary("incidents", {
            total: "4",
            highSeverity: 1,
            open: 1,
            closed: {},
        });
        expect(value).toMatchObject({ total: null, closed: null });
        expect(absent).toEqual(["Total logged incidents", "Closed & Resolved"]);
    });

    it.each([null, [], "text"])("survives an answer of %j", answer => {
        expect(readSummary("carers", answer).absent).toHaveLength(4);
    });
});

describe("readRows", () => {
    it("does not call a field absent when any row has it", () => {
        const whole = {
            visitRef: "VIS-1",
            patientName: "Ada",
            patientCode: "PC-1",
            carerName: "Bola",
            supervisorName: "Obi",
            scheduledStart: "2026-12-01T08:00:00Z",
            scheduledMinutes: 60,
            reason: null,
            status: "MISSED",
        };
        const { value, absent } = readRows("missed-visits", [
            whole,
            { visitRef: "VIS-2" },
        ]);
        expect(absent).toEqual([]);
        expect(value[1]).toMatchObject({
            visitRef: "VIS-2",
            patientName: null,
        });
    });

    it("has nothing absent without rows", () => {
        expect(readRows("visits", [])).toEqual({ value: [], absent: [] });
    });
});

describe("the message for developers", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
    });

    it("names the fields, but never what they hold about a patient", () => {
        vi.stubEnv("NODE_ENV", "development");
        const warn = vi.spyOn(console, "warn").mockReturnValue();
        readRows("incidents", [{ patient: "Amina Okafor", severity: "HIGH" }]);
        expect(warn).toHaveBeenCalledOnce();
        const message = String(warn.mock.calls[0]);
        expect(message).toContain("The server sent: patient, severity");
        expect(message).not.toMatch(/Amina|HIGH/);
    });

    it("stays quiet in production", () => {
        vi.stubEnv("NODE_ENV", "production");
        const warn = vi.spyOn(console, "warn").mockReturnValue();
        readRows("incidents", [{}]);
        expect(warn).not.toHaveBeenCalled();
    });
});
