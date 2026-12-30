import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    a11yProblems,
    READ_ONLY,
    renderAs,
} from "@/features/training/components/training.test-utils";
import * as csv from "@/lib/csv";
import { notify } from "@/lib/notify";

import { CarerTrainingScreen } from "./CarerTrainingScreen";
import { MatrixScreen } from "./MatrixScreen";

// covers: spec 0030 AC-7 to AC-11, Figma 4458:37923, 4458:38052, 4458:38249, 4458:38366 and 4458:38498

const download = vi.spyOn(csv, "downloadCsv").mockImplementation(() => {});
const success = vi.spyOn(notify, "success");
const cards = () =>
    within(screen.getByRole("list", { name: "Carers" })).getAllByRole("link");
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
    download.mockClear();
    success.mockClear();
});

describe("Training matrix", () => {
    it("shows the Figma's figures, counted from the carers", () => {
        renderAs(<MatrixScreen />);
        for (const text of [
            "50.0%",
            "5 of 10 carers fully compliant",
            "Across 4 carers needing attention",
            "Reminders sent to 2 carers",
            "Across 4 staff types (Matrix active)",
        ])
            expect(screen.getByText(text)).toBeVisible();
        expect(cards()).toHaveLength(6);
    });

    it("exports only the carers the tab shows", async () => {
        const user = renderAs(<MatrixScreen />);
        await user.click(screen.getByRole("tab", { name: "Expiring" }));
        await waitFor(() => expect(cards()).toHaveLength(2));
        await user.click(button("Export CSV"));
        expect(
            download.mock.calls[0][2].map(
                row => (row as { fullName: string }).fullName,
            ),
        ).toEqual(["Mary Adekunle", "Chidi Okonkwo"]);
    });

    it("shows the empty state with no carers", () => {
        renderAs(<MatrixScreen carers={[]} />);
        expect(
            screen.getByText("No training matrix available yet"),
        ).toBeVisible();
    });
});

describe("Carer training", () => {
    it("shows no reminder for a compliant carer", () => {
        renderAs(<CarerTrainingScreen carerId="sola-akinwale" />);
        expect(screen.getByText("100% (6 of 6 valid)")).toBeVisible();
        expect(screen.queryByText("Send compliance reminder")).toBeNull();
    });

    it("sends a reminder and logs it", async () => {
        const user = renderAs(<CarerTrainingScreen carerId="daniel-obi" />);
        expect(screen.getByText("83.3% (5 of 6 valid)")).toBeVisible();

        await user.click(button("Send follow-up"));
        expect(
            await screen.findByText("Choose at least one way to send it"),
        ).toBeVisible();
        expect(success).not.toHaveBeenCalled();

        await user.click(screen.getByRole("checkbox", { name: "Email" }));
        await user.click(screen.getByRole("checkbox", { name: "In-App push" }));
        await user.type(
            screen.getByRole("textbox", { name: "Message" }),
            "Please finish your course.",
        );
        await user.click(button("Send follow-up"));
        await waitFor(() =>
            expect(success).toHaveBeenCalledWith(
                "Reminder sent",
                "Daniel Obi will get it by email and in app push.",
            ),
        );
        expect(screen.getByText("Compliance reminder sent")).toBeVisible();
        expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue(
            "",
        );
    });

    it("hides the reminder without write access", () => {
        renderAs(<CarerTrainingScreen carerId="daniel-obi" />, READ_ONLY);
        expect(screen.queryByText("Send compliance reminder")).toBeNull();
    });

    it("shows the not found page for an unknown carer", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => renderAs(<CarerTrainingScreen carerId="nope" />)).toThrow(
            /NEXT_HTTP_ERROR_FALLBACK;404/,
        );
    });
});

describe("Matrix filters", () => {
    it("filters by staff type together with the tab, and resets", async () => {
        const user = renderAs(<MatrixScreen />);
        await user.click(screen.getByRole("tab", { name: "Overdue" }));
        await waitFor(() => expect(cards()).toHaveLength(4));

        await user.click(screen.getByRole("button", { name: /Filters/ }));
        await user.click(
            await screen.findByRole("checkbox", { name: "Junior Carer" }),
        );
        await user.click(button("Apply"));
        await waitFor(() => expect(cards()).toHaveLength(2));
        expect(cards()[0]).toHaveTextContent("Sarah Eze");
        expect(cards()[1]).toHaveTextContent("Nneka Obiora");

        await user.click(screen.getByRole("button", { name: /Filters/ }));
        await user.click(await screen.findByRole("button", { name: "Reset" }));
        await waitFor(() => expect(cards()).toHaveLength(4));
    });
});

describe("Carer export", () => {
    it("exports that carer's transcripts, with no date for an overdue one", async () => {
        const user = renderAs(<CarerTrainingScreen carerId="daniel-obi" />);
        await user.click(button("Export"));

        const [name, columns, rows] = download.mock.calls[0];
        expect(name).toBe("training-daniel-obi.csv");
        const lines = csv.toCsv(columns, rows).split("\r\n");
        expect(lines).toHaveLength(7);
        expect(lines[0]).toBe(
            '"Course","Status","Completed","Expiry or due date"',
        );
        expect(lines).toContain(
            '"Manual Handling","Completed","2026-04-12","2027-04-12"',
        );
        expect(lines).toContain(
            '"Safeguarding Adults","Overdue","","2026-11-30"',
        );
    });
});

describe("Accessibility", () => {
    it("finds no problems on the matrix or a carer with a reminder", async () => {
        renderAs(<MatrixScreen />);
        expect(await a11yProblems()).toEqual([]);
        cleanup();
        renderAs(<CarerTrainingScreen carerId="daniel-obi" />);
        expect(await a11yProblems()).toEqual([]);
    });
});
