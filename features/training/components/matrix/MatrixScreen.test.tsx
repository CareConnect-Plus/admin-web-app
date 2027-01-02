import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    choose,
    dialog,
    notFoundPage,
    READ_ONLY,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import {
    a11yProblems,
    failWith,
    loseAnswer,
    recordBodies,
    recordReads,
    recordSaves,
    training,
} from "@/features/training/components/training.test-utils";
import { downloadBlob, downloadCsv, toCsv } from "@/lib/csv";
import { toIsoDate } from "@/lib/format";
import { MOCK_STAFF_TYPES } from "@/mocks/fixtures/finance";
import { server } from "@/mocks/node";

import { CarerTrainingScreen } from "./CarerTrainingScreen";
import { MatrixScreen } from "./MatrixScreen";

// covers: spec 0030 AC-1, AC-12 to AC-17

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));
vi.mock("@/lib/csv", async original => ({
    ...(await original<typeof import("@/lib/csv")>()),
    downloadBlob: vi.fn(),
    downloadCsv: vi.fn(),
}));

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

const cards = () =>
    within(screen.getByRole("list", { name: "Carers" })).getAllByRole("link");
const recordOf = (name: string) =>
    training().carers.find(({ carer }) => carer?.carerName === name)!;
async function openMatrix() {
    const user = await renderPatients(<MatrixScreen />);
    await settled();
    return user;
}
async function openCarer(name: string, email?: string) {
    const user = await renderPatients(
        <CarerTrainingScreen carerId={recordOf(name).carer!.carerId!} />,
        { email },
    );
    await screen.findByRole("heading", { level: 1, name });
    return user;
}
const row = (course: string) =>
    within(
        screen
            .getAllByText(course)
            .map(text => text.closest("li"))
            .find(item => item !== null)!,
    );

describe("Training matrix", () => {
    it("shows the API's figures and six carers to a page (AC-12)", async () => {
        await openMatrix();
        expect(
            screen.getByText("Expiring soon").nextElementSibling,
        ).toHaveTextContent("2");
        expect(cards()).toHaveLength(6);
        expect(screen.getAllByRole("tab").map(tab => tab.textContent)).toEqual([
            "All",
            "Fully compliant",
            "Overdue",
            "Expiring",
            "In progress",
        ]);
    });

    it("never shows a missing figure as 0 (AC-17)", async () => {
        training().carers = training().carers.filter(
            ({ courses }) => courses.length === 0,
        );
        await openMatrix();
        expect(
            screen.getByText("Overall compliance rate").nextElementSibling,
        ).toHaveTextContent("Not available");
        expect(cards()[0]).toHaveTextContent("No required courses");
        expect(cards()[0]).not.toHaveTextContent("0%");
    });

    it("exports the tab, staff type and search on screen, with no page (AC-13)", async () => {
        const user = await openMatrix();
        await user.click(screen.getByRole("tab", { name: "Overdue" }));
        await user.click(button(/Filters/));
        await choose(user, "Staff type", "Junior Carer");
        await user.click(button("Apply"));
        await user.type(screen.getByRole("searchbox"), "nneka");
        await waitFor(() => expect(cards()).toHaveLength(1));
        const reads = recordReads();
        await user.click(button("Export CSV"));
        await waitFor(() => expect(downloadBlob).toHaveBeenCalled());
        const [path, query] = reads
            .find(read => read.includes("export"))!
            .split("?");
        expect(path).toBe("/matrix/export");
        expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
            status: "OVERDUE",
            search: "nneka",
            staffTypeId: MOCK_STAFF_TYPES[1].id,
        });
        expect(vi.mocked(downloadBlob).mock.calls[0][0]).toBe(
            "training-matrix.csv",
        );
    });

    it("shows a carer with no name or id without a link (AC-17)", async () => {
        Object.assign(training().carers[0].carer!, {
            carerId: null,
            carerName: null,
        });
        await openMatrix();
        expect(screen.getByText("Name not recorded").closest("a")).toBeNull();
    });
});

describe("Carer training", () => {
    it("shows every status with the date that matters (AC-14)", async () => {
        await openCarer("Mary Adekunle");
        expect(row("Manual Handling").getByText("Expired")).toBeVisible();
        expect(row("Manual Handling").getByText(/^Expired: /)).toBeVisible();
        expect(row("Safeguarding Adults").getByText(/^Due: /)).toBeVisible();
        expect(row("Fire Safety").getByText(/^Expires: /)).toBeVisible();
        expect(row("Infection Control").getByText("Not started")).toBeVisible();
    });

    it("counts days overdue from the due date (AC-14)", async () => {
        await openCarer("Nneka Obiora");
        expect(
            row("Safeguarding Adults").getByText(/30 days overdue/),
        ).toBeVisible();
    });

    it("exports the transcripts on the page without a name (AC-14)", async () => {
        const user = await openCarer("Nneka Obiora");
        await user.click(button("Export"));
        const [name, columns, rows] = vi.mocked(downloadCsv).mock.calls[0];
        expect(name).toBe("training-record.csv");
        const lines = toCsv(columns, rows).split("\r\n");
        expect(lines[0]).toBe('"Course","Status","Completed","Expires","Due"');
        expect(lines).toHaveLength(5);
    });

    it("says there are no required courses, never 0% (AC-17)", async () => {
        await openCarer("Ola Rotimi");
        expect(screen.getAllByText("No required courses")).not.toHaveLength(0);
        expect(screen.queryByText(/\d%/)).toBeNull();
        expect(screen.queryByText("Send compliance reminder")).toBeNull();
    });

    it("leaves out the compliance card when the API sends no carer (AC-14)", async () => {
        const record = recordOf("Nneka Obiora");
        const id = record.carer!.carerId!;
        server.use(
            (await import("msw")).http.get("*/training/matrix/:id", () =>
                Response.json({ courses: record.courses, history: [] }),
            ),
        );
        await renderPatients(<CarerTrainingScreen carerId={id} />);
        expect(
            await screen.findByRole("heading", { name: "Name not recorded" }),
        ).toBeVisible();
        expect(screen.queryByText("Compliance")).toBeNull();
    });

    it("shows the not found page for an unknown carer (AC-17)", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        await renderPatients(<CarerTrainingScreen carerId="nope" />);
        expect(await notFoundPage()).toBeVisible();
    });
});

describe("Reminders", () => {
    const message = () => screen.getByRole("textbox", { name: "Message" });
    async function send(user: UserEvent) {
        await user.click(screen.getByRole("checkbox", { name: "In app" }));
        await user.type(message(), "Please finish.");
        await user.click(button("Send follow-up"));
    }

    it("needs a channel and a message, then clears and logs it (AC-15)", async () => {
        const user = await openCarer("Nneka Obiora");
        await user.click(button("Send follow-up"));
        expect(
            await screen.findByText("Choose at least one way to send it"),
        ).toBeVisible();
        expect(screen.getByText("Enter a message")).toBeVisible();
        await send(user);
        expect(await screen.findByText("Reminder sent")).toBeVisible();
        await waitFor(() => expect(message()).toHaveValue(""));
    });

    it("keeps the message after a lost answer, and sends once (AC-15)", async () => {
        loseAnswer("post", "/matrix/:id/reminder");
        const user = await openCarer("Nneka Obiora");
        const saves = recordSaves();
        await send(user);
        await waitFor(() => expect(notify.error).toHaveBeenCalled());
        expect(message()).toHaveValue("Please finish.");
        expect(saves).toHaveLength(1);
    });
});

describe("Renewals", () => {
    const start = async (user: UserEvent) => {
        await user.click(button("Start renewal, Manual Handling"));
        const question = await dialog("Start renewal?");
        expect(
            question.getByText(
                "Mary Adekunle's last attempt at Manual Handling will be cleared so they can take it again.",
            ),
        ).toBeVisible();
        return () =>
            user.click(question.getByRole("button", { name: "Start renewal" }));
    };

    it("offers it on expiring and expired courses only, then starts it (AC-16)", async () => {
        const user = await openCarer("Mary Adekunle");
        expect(
            screen.getAllByRole("button", { name: /^Start renewal/ }),
        ).toHaveLength(2);
        await (
            await start(user)
        )();
        expect(await screen.findByText("Renewal started")).toBeVisible();
        expect(row("Manual Handling").getByText("Not started")).toBeVisible();
    });

    it("says so when the server answers 409, though it still reads expired (AC-16)", async () => {
        failWith(
            "post",
            "/matrix/:id/courses/:courseId/renew",
            409,
            "NOT_EXPIRING",
        );
        const user = await openCarer("Mary Adekunle");
        await (
            await start(user)
        )();
        await waitFor(() =>
            expect(notify.warning).toHaveBeenCalledWith(
                "This course can no longer be renewed",
                "The page now shows the newest record.",
            ),
        );
    });

    it("sends nothing when the course has moved on (AC-16)", async () => {
        const user = await openCarer("Mary Adekunle");
        const saves = recordSaves();
        const confirm = await start(user);
        Object.assign(recordOf("Mary Adekunle").courses[0], {
            status: "COMPLETED",
            completedAt: `${toIsoDate(new Date())}T09:00:00Z`,
        });
        await confirm();
        await waitFor(() => expect(notify.warning).toHaveBeenCalled());
        expect(saves).toEqual([]);
        expect(
            await row("Manual Handling").findByText("Completed"),
        ).toBeVisible();
    });
});

describe("A reader", () => {
    it("sees neither reminders nor renewals (AC-1)", async () => {
        await openCarer("Mary Adekunle", READ_ONLY);
        expect(screen.queryByText("Send compliance reminder")).toBeNull();
        expect(screen.queryByRole("button", { name: /renewal/ })).toBeNull();
    });
});

describe("Accessibility", () => {
    it("finds no problems on the matrix", async () => {
        await openMatrix();
        expect(await a11yProblems()).toEqual([]);
    });
    it("finds no problems on a carer with a reminder and renewals", async () => {
        await openCarer("Mary Adekunle");
        expect(await a11yProblems()).toEqual([]);
    });
});

describe("Matrix, further cases", () => {
    it("goes back to the first page when the tab changes (AC-12)", async () => {
        const user = await openMatrix();
        await user.click(button("Next"));
        await waitFor(() => expect(cards()).toHaveLength(3));
        const reads = recordReads();
        await user.click(screen.getByRole("tab", { name: "Fully compliant" }));
        await waitFor(() => expect(reads).not.toHaveLength(0));
        const sent = new URLSearchParams(reads.at(-1)!.split("?")[1]);
        expect(Object.fromEntries(sent)).toEqual({
            status: "COMPLIANT",
            page: "0",
            size: "6",
        });
    });

    it("exports the words in the box, before the list catches up (AC-13)", async () => {
        const user = await openMatrix();
        const reads = recordReads();
        await user.click(screen.getByRole("searchbox"));
        await user.paste("nneka");
        await user.click(button("Export CSV"));
        await waitFor(() => expect(downloadBlob).toHaveBeenCalled());
        expect(reads.find(read => read.includes("export"))).toBe(
            "/matrix/export?search=nneka",
        );
    });

    it("downloads nothing when the export fails (AC-13)", async () => {
        failWith("get", "/matrix/export", 500);
        const user = await openMatrix();
        await user.click(button("Export CSV"));
        await waitFor(() => expect(notify.error).toHaveBeenCalledTimes(1));
        expect(downloadBlob).not.toHaveBeenCalled();
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("keeps the cards when only the figures fail (AC-17)", async () => {
        failWith("get", "/matrix/summary", 500);
        await openMatrix();
        expect(
            await screen.findByText("Could not load the training figures"),
        ).toBeVisible();
        expect(cards()).toHaveLength(6);
    });
});

describe("Carer page, further cases", () => {
    it("hides the reminder when every course is complete (AC-15)", async () => {
        const done = training().carers[0].carer!.carerName!;
        await openCarer(done);
        expect(screen.queryByText("Send compliance reminder")).toBeNull();
        expect(screen.queryByRole("button", { name: /renewal/ })).toBeNull();
    });

    it("says Not recorded for a missing date or course name (AC-17)", async () => {
        Object.assign(recordOf("Nneka Obiora").courses[1], {
            courseName: null,
            dueOn: null,
        });
        await openCarer("Nneka Obiora");
        expect(screen.getByText("Due: Not recorded")).toBeVisible();
        expect(screen.getByText("Not recorded")).toBeVisible();
        expect(screen.queryByText(/days overdue/)).toBeNull();
    });

    it("reads a status it does not know as words (AC-14)", async () => {
        Object.assign(recordOf("Nneka Obiora").courses[1], {
            status: "ON_HOLD",
        });
        await openCarer("Nneka Obiora");
        expect(row("Safeguarding Adults").getByText("On hold")).toBeVisible();
    });

    it("sends both channels and the trimmed message (AC-15)", async () => {
        const user = await openCarer("Nneka Obiora");
        const bodies = recordBodies<object>();
        await user.click(screen.getByRole("checkbox", { name: "Email" }));
        await user.click(screen.getByRole("checkbox", { name: "In app" }));
        await user.type(
            screen.getByRole("textbox", { name: "Message" }),
            " Please finish. ",
        );
        await user.click(button("Send follow-up"));
        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "Reminder sent",
                "Nneka Obiora will get it by email and in the app.",
            ),
        );
        expect(bodies).toEqual([
            { channels: ["EMAIL", "IN_APP"], message: "Please finish." },
        ]);
    });

    it("keeps the record on screen when a refresh fails (AC-17)", async () => {
        const user = await openCarer("Nneka Obiora");
        loseAnswer("post", "/matrix/:id/reminder");
        failWith("get", "/matrix/:id", 500);
        await user.click(screen.getByRole("checkbox", { name: "Email" }));
        await user.type(
            screen.getByRole("textbox", { name: "Message" }),
            "Please finish.",
        );
        await user.click(button("Send follow-up"));
        expect(
            await screen.findByText("This page could not refresh"),
        ).toBeVisible();
        expect(row("Safeguarding Adults").getByText("Overdue")).toBeVisible();
    });
});

describe("Renewals, further cases (AC-16)", () => {
    const press = async (user: UserEvent, name: string) => {
        await user.click(button("Start renewal, Manual Handling"));
        const question = await dialog("Start renewal?");
        await user.click(question.getByRole("button", { name }));
    };

    it("offers none for a course with no id", async () => {
        recordOf("Mary Adekunle").courses[0].courseId = null;
        await openCarer("Mary Adekunle");
        expect(
            screen.getAllByRole("button", { name: /^Start renewal/ }),
        ).toHaveLength(1);
    });

    it("sends nothing when it is cancelled", async () => {
        const user = await openCarer("Mary Adekunle");
        const saves = recordSaves();
        await press(user, "Cancel");
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(saves).toEqual([]);
    });

    it("sends nothing when the check before it fails", async () => {
        const user = await openCarer("Mary Adekunle");
        const saves = recordSaves();
        failWith("get", "/matrix/:id", 500);
        await press(user, "Start renewal");
        await waitFor(() =>
            expect(notify.error.mock.calls[0]?.[0]).toBe("Nothing was saved"),
        );
        expect(saves).toEqual([]);
    });

    it("sends once when the answer is lost, and claims no success", async () => {
        loseAnswer("post", "/matrix/:id/courses/:courseId/renew");
        const user = await openCarer("Mary Adekunle");
        const saves = recordSaves();
        await press(user, "Start renewal");
        await waitFor(() => expect(notify.error).toHaveBeenCalledTimes(1));
        expect(saves).toHaveLength(1);
        expect(notify.success).not.toHaveBeenCalled();
    });
});
