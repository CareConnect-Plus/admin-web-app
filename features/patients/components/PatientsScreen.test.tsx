import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import {
    PATIENTS_STUB,
    setPatientsStub,
} from "@/features/patients/stubs/patients";
import { a11yProblems } from "@/features/training/components/training.test-utils";

import { READ_ONLY, button, renderPatients } from "./patients.test-utils";
import { PatientsScreen } from "./PatientsScreen";

// covers: spec 0031 AC-2, AC-12, AC-13, Figma 4458:48014 and 4458:48125

/** The patients on this page, by the link that names each row. */
const names = () =>
    within(screen.getByRole("table"))
        .getAllByRole("row")
        .slice(1)
        .map(row => row.textContent?.split("PC-")[0]);

beforeEach(() => setPatientsStub(PATIENTS_STUB));

describe("PatientsScreen", () => {
    it("shows five patients to a page and the rest on the next (AC-2)", async () => {
        const user = renderPatients(<PatientsScreen />);
        expect(names()).toEqual([
            "Amina Okafor",
            "Oluwole Adeyemi",
            "Grace Eze",
            "Musa Ibrahim",
            "Ngozi Nwosu",
        ]);

        await user.click(button("Next"));
        await waitFor(() =>
            expect(names()).toEqual([
                "Uche Okonkwo",
                "Halima Yusuf",
                "Tunde Bakare",
            ]),
        );
    });

    it("counts all, awaiting and active patients (AC-2)", () => {
        renderPatients(<PatientsScreen />);
        for (const [label, value] of [
            ["Total patients", "8"],
            ["Awaiting assessment", "3"],
            ["Active care", "3"],
        ])
            expect(screen.getByText(label).parentElement).toHaveTextContent(
                `${label}${value}`,
            );
    });

    it("narrows the rows by tab and by filter (AC-2)", async () => {
        const user = renderPatients(<PatientsScreen />);
        await user.click(screen.getByRole("tab", { name: "Inactive Care" }));
        await waitFor(() => expect(names()).toEqual(["Grace Eze"]));

        await user.click(screen.getByRole("tab", { name: "All" }));
        await user.click(button(/Filters/));
        await user.click(
            await screen.findByRole("checkbox", { name: "Care Plan Required" }),
        );
        await user.click(button("Apply"));
        await waitFor(() => expect(names()).toEqual(["Ngozi Nwosu"]));
    });

    it("opens on the tab the URL names (AC-2)", () => {
        renderPatients(<PatientsScreen />, {
            search: "?patients_tab=inactive",
        });
        expect(names()).toEqual(["Grace Eze"]);
    });

    it("shows the empty state when nobody is registered (AC-13)", () => {
        setPatientsStub([]);
        renderPatients(<PatientsScreen />);
        expect(screen.getByText("No patients yet")).toBeVisible();
    });

    it("hides Add Patient from a read only user (AC-12)", () => {
        renderPatients(<PatientsScreen />, { email: READ_ONLY });
        expect(names()).toHaveLength(5);
        expect(
            screen.queryByRole("link", { name: "Add Patient" }),
        ).not.toBeInTheDocument();
    });

    it("has no accessibility problems", async () => {
        renderPatients(<PatientsScreen />);
        expect(await a11yProblems()).toEqual([]);
    });
});
