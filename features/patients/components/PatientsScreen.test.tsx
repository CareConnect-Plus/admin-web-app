import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import type { OnUrlUpdateFunction } from "nuqs/adapters/testing";
import { describe, expect, it, vi } from "vitest";

import { a11yProblems } from "@/features/training/components/training.test-utils";
import { apiUrl } from "@/lib/api/url";
import { server } from "@/mocks/node";
import { apiError } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";

import {
    button,
    READ_ONLY,
    renderPatients,
    settled,
} from "./patients.test-utils";
import { PatientsScreen } from "./PatientsScreen";

// covers: spec 0031 AC-2, AC-12, AC-13, AC-17, Figma 4458:48014 and 4458:48125

/** The patients on this page, by the link that names each row. */
const names = () =>
    within(screen.getByRole("table"))
        .getAllByRole("row")
        .slice(1)
        .map(row => row.textContent?.split("PC-")[0]);
const shows = (...expected: string[]) =>
    waitFor(() => expect(names()).toEqual(expected));
const FIRST_PAGE = [
    "Amina Okafor",
    "Oluwole Adeyemi",
    "Grace Eze",
    "Musa Ibrahim",
    "Ngozi Nwosu",
];

describe("PatientsScreen", () => {
    it("shows five patients to a page and the rest on the next (AC-2)", async () => {
        const user = await renderPatients(<PatientsScreen />);
        await shows(...FIRST_PAGE);
        await user.click(button("Next"));
        await shows("Uche Okonkwo", "Halima Yusuf", "Tunde Bakare");
    });

    it("counts all, awaiting and active patients (AC-2)", async () => {
        await renderPatients(<PatientsScreen />);
        for (const [label, value] of [
            ["Total patients", "8"],
            ["Awaiting assessment", "3"],
            ["Active care", "3"],
        ])
            await waitFor(() =>
                expect(screen.getByText(label).parentElement).toHaveTextContent(
                    `${label}${value}`,
                ),
            );
    });

    it("sends one status: the filter moves to All, a tab clears the filter (AC-2)", async () => {
        const user = await renderPatients(<PatientsScreen />);
        await shows(...FIRST_PAGE);
        await user.click(screen.getByRole("tab", { name: "Inactive Care" }));
        await shows("Grace Eze");

        await user.click(button(/Filters/));
        await user.click(await screen.findByLabelText("Status"));
        await user.click(
            await screen.findByRole("option", { name: "Care Plan Required" }),
        );
        await user.click(button("Apply"));
        await shows("Ngozi Nwosu");
        expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute(
            "aria-selected",
            "true",
        );

        await user.click(screen.getByRole("tab", { name: "Inactive Care" }));
        await shows("Grace Eze");
    });

    it("searches with the tab, from page 1, and clears (AC-17)", async () => {
        const user = await renderPatients(<PatientsScreen />);
        await shows(...FIRST_PAGE);
        await user.click(button("Next"));
        await shows("Uche Okonkwo", "Halima Yusuf", "Tunde Bakare");

        const box = screen.getByRole("searchbox", { name: "Search patients" });
        await user.type(box, " grace.eze@ ");
        await shows("Grace Eze");

        await user.click(screen.getByRole("tab", { name: "Care Active" }));
        await user.click(await screen.findByRole("button", { name: /clear/i }));
        await shows(...FIRST_PAGE);
        expect(box).toHaveValue("");
    });

    it.each([
        ["name", "HALIMA", "Halima Yusuf"],
        ["patient code", "PC-000119", "Uche Okonkwo"],
        ["phone", "7012345678", "Uche Okonkwo"],
    ])("finds a patient by %s (AC-17)", async (_, text, found) => {
        const user = await renderPatients(<PatientsScreen />);
        await shows(...FIRST_PAGE);
        await user.type(screen.getByRole("searchbox"), text);
        await shows(found);
    });

    it("searches inside the chosen tab, and never puts the text in the URL (AC-17)", async () => {
        const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
        const user = await renderPatients(<PatientsScreen />, { onUrlUpdate });
        await shows(...FIRST_PAGE);
        await user.type(screen.getByRole("searchbox"), "grace");
        await shows("Grace Eze");

        await user.click(screen.getByRole("tab", { name: "Care Active" }));
        expect(
            await screen.findByText("No results match these filters"),
        ).toBeVisible();
        await user.click(screen.getByRole("tab", { name: "Inactive Care" }));
        await shows("Grace Eze");

        const urls = onUrlUpdate.mock.calls.map(([{ queryString }]) =>
            queryString.toLowerCase(),
        );
        expect(urls.at(-1)).toContain("inactive");
        expect(urls.filter(url => url.includes("grace"))).toEqual([]);
    });

    it("opens on the tab the URL names (AC-2)", async () => {
        await renderPatients(<PatientsScreen />, {
            search: "?patients_tab=inactive",
        });
        await shows("Grace Eze");
    });

    it("shows the empty state when nobody is registered (AC-13)", async () => {
        getMockStore().patients = [];
        await renderPatients(<PatientsScreen />);
        expect(await screen.findByText("No patients yet")).toBeVisible();
    });

    it("says so, and can try again, when the API fails (AC-13)", async () => {
        const fail = () => apiError(500, "INTERNAL", "Try later.");
        server.use(
            http.get(apiUrl("/api/v1/admin/tenant/patients"), fail),
            http.get(apiUrl("/api/v1/admin/tenant/patients/summary"), fail),
        );
        const user = await renderPatients(<PatientsScreen />);
        expect(
            await screen.findByText("Could not load the patient figures"),
        ).toBeVisible();
        await waitFor(() =>
            expect(
                screen.getAllByRole("button", { name: /try again|retry/i }),
            ).toHaveLength(2),
        );
        server.resetHandlers();
        for (const retry of screen.getAllByRole("button", {
            name: /try again|retry/i,
        }))
            await user.click(retry);
        await shows(...FIRST_PAGE);
    });

    it("hides Add Patient from a read only user (AC-12)", async () => {
        await renderPatients(<PatientsScreen />, { email: READ_ONLY });
        await shows(...FIRST_PAGE);
        expect(
            screen.queryByRole("link", { name: "Add Patient" }),
        ).not.toBeInTheDocument();
    });

    it("has no accessibility problems", async () => {
        await renderPatients(<PatientsScreen />);
        await shows(...FIRST_PAGE);
        await settled();
        expect(await a11yProblems()).toEqual([]);
    });
});
