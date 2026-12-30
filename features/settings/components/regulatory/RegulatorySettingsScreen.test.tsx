import Link from "next/link";
import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { login, logout } from "@/features/auth/reducer/authSlice";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { RegulatorySettingsScreen } from "@/features/settings/components/regulatory/RegulatorySettingsScreen";
import { buildVisibleNav } from "@/features/shell/nav";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { store } from "@/redux/store";

// covers: spec 0018 (AC-1, AC-3 to AC-7)

const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));

function renderScreen(email = "platform@careconnect.test") {
    store.dispatch(login(stubAdminUser(email)));
    render(
        <TestProviders store={store}>
            {/* Stands in for a sidebar link, for the discard prompt. */}
            <Link href="/settings/sessions">Sessions</Link>
            <RegulatorySettingsScreen />
        </TestProviders>,
    );
}

afterEach(() => {
    cleanup();
    store.dispatch(logout());
    push.mockClear();
});

const radio = (name: RegExp) => screen.getByRole("radio", { name });
const box = (name: string | RegExp) => screen.getByRole("checkbox", { name });
const save = () => screen.getByRole("button", { name: "Save Changes" });
const fact = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;

type User = ReturnType<typeof userEvent.setup>;

async function retype(user: User, label: string, value: string) {
    const input = screen.getByLabelText(label);
    await user.clear(input);
    if (value) await user.type(input, value);
}

/** Saves and waits until the form has taken the saved values. */
async function saveAndSettle(user: User) {
    await user.click(save());
    await waitFor(
        () => expect(save()).toHaveAccessibleDescription("No changes yet"),
        { timeout: 3000 },
    );
}

/** Fills the two required choices and confirms residency, then saves. */
async function confirmResidency(user: User) {
    await user.click(box(/I confirm all patient/));
    await user.click(radio(/Immediate Anonymization/));
    await user.click(box("CSV"));
    await saveAndSettle(user);
    expect(screen.getByText("Confirmed")).toBeVisible();
}

const verifiedAt = () =>
    fact("Last verified")?.querySelector("time")?.getAttribute("datetime");

describe("RegulatorySettingsScreen", () => {
    it("is on the platform portal only (AC-1)", () => {
        const href = "/settings/regulatory-compliance";
        const platform = stubAdminUser("platform@careconnect.test");
        const tenant = stubAdminUser("anyone@careconnect.test");
        const settings = buildVisibleNav("PLATFORM", platform.permissions).find(
            e => e.label === "Settings",
        );
        if (!settings || settings.kind === "link") throw new Error("no group");
        expect(settings.children.at(-1)).toEqual({
            label: "Regulatory & Compliance",
            href,
        });
        expect(resolveRouteAccess(href, tenant.permissions, "TENANT")).toBe(
            "deny",
        );
    });

    it("shows the cooling-off window only for Scheduled Deletion (AC-4)", async () => {
        const user = userEvent.setup();
        renderScreen();
        expect(screen.queryByLabelText("Cooling-off window")).toBeNull();
        await user.click(radio(/Scheduled Deletion/));
        expect(screen.getByLabelText("Cooling-off window")).toHaveValue("30");
        await user.click(radio(/Immediate Anonymization/));
        expect(screen.queryByLabelText("Cooling-off window")).toBeNull();
    });

    it("saves and records who confirmed residency (AC-3)", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.click(box(/I confirm all patient/));
        // The badge follows the saved value, not the tick.
        expect(screen.getByText("Pending Confirmation")).toBeVisible();
        await user.click(radio(/Immediate Anonymization/));
        await user.click(box("CSV"));
        await user.click(save());

        expect(
            await screen.findByText("Confirmed", {}, { timeout: 3000 }),
        ).toBeVisible();
        expect(fact("Hosting region")).toHaveTextContent("Nigeria");
        expect(fact("Verified by")).toHaveTextContent("Stub Platform Owner");
        await waitFor(() =>
            expect(save()).toHaveAccessibleDescription("No changes yet"),
        );
        expect(box("CSV")).toBeChecked();
    });

    it("blocks a missing choice and an out of range number (AC-5)", async () => {
        const user = userEvent.setup();
        renderScreen();
        const patient = screen.getByLabelText("Patient Data");
        await user.clear(patient);
        await user.type(patient, "0");
        await user.click(save());
        expect(
            await screen.findByText(
                "Enter a whole number of years from 1 to 100",
            ),
        ).toBeVisible();
        expect(screen.getByText("Choose a default action")).toBeVisible();
        expect(
            screen.getByText("Select at least one export format"),
        ).toBeVisible();
        expect(patient).toHaveFocus();
        expect(screen.getByText("Pending Confirmation")).toBeVisible();
    });

    it("puts the saved values back on Cancel (AC-6)", async () => {
        const user = userEvent.setup();
        renderScreen();
        const audit = screen.getByLabelText("Audit Logs");
        await user.clear(audit);
        await user.type(audit, "9");
        await user.click(box("PDF"));
        await user.click(screen.getByRole("button", { name: "Cancel" }));
        expect(audit).toHaveValue("2");
        expect(box("PDF")).not.toBeChecked();
    });

    it("shows values and no controls without write access (AC-7)", () => {
        renderScreen("auditor@careconnect.test");
        expect(fact("Patient Data")).toHaveTextContent("5 years");
        for (const role of ["textbox", "checkbox", "radio", "button"]) {
            expect(screen.queryByRole(role)).toBeNull();
        }
    });

    it("keeps the first confirmation when other values are saved (AC-3)", async () => {
        const user = userEvent.setup();
        renderScreen();
        await confirmResidency(user);
        const first = verifiedAt();
        expect(first).toBeTruthy();

        await retype(user, "Audit Logs", "4");
        await saveAndSettle(user);
        expect(screen.getByLabelText("Audit Logs")).toHaveValue("4");
        expect(verifiedAt()).toBe(first);
    });

    it("clears the confirmation when it is unticked and saved (AC-3)", async () => {
        const user = userEvent.setup();
        renderScreen();
        await confirmResidency(user);

        await user.click(box(/I confirm all patient/));
        // Still confirmed until the change is saved.
        expect(screen.getByText("Confirmed")).toBeVisible();
        await saveAndSettle(user);
        expect(screen.getByText("Pending Confirmation")).toBeVisible();
        for (const label of [
            "Hosting region",
            "Last verified",
            "Verified by",
        ]) {
            expect(fact(label)).toHaveTextContent("Not confirmed yet");
        }
    });

    it.each(["101", "2.5", "-1", "abc"])(
        "rejects %s years of retention (AC-5)",
        async value => {
            const user = userEvent.setup();
            renderScreen();
            await retype(user, "Visit Records", value);
            await user.click(save());
            expect(
                await screen.findByText(
                    "Enter a whole number of years from 1 to 100",
                ),
            ).toBeVisible();
            expect(screen.getByLabelText("Visit Records")).toBeInvalid();
        },
    );

    it("asks for an empty retention value (AC-5)", async () => {
        const user = userEvent.setup();
        renderScreen();
        await retype(user, "Visit Records", "");
        await user.click(save());
        expect(
            await screen.findByText("Enter the number of years"),
        ).toBeVisible();
    });

    it("accepts the smallest and largest limits (AC-5)", async () => {
        const user = userEvent.setup();
        renderScreen();
        await retype(user, "Patient Data", "1");
        await retype(user, "Visit Records", "100");
        await user.click(radio(/Scheduled Deletion/));
        await retype(user, "Cooling-off window", "365");
        await user.click(box("PDF"));
        await saveAndSettle(user);
        expect(screen.getByLabelText("Visit Records")).toHaveValue("100");
        expect(screen.getByLabelText("Cooling-off window")).toHaveValue("365");
    });

    it.each([
        ["0", "Enter a whole number of days from 1 to 365"],
        ["366", "Enter a whole number of days from 1 to 365"],
        ["", "Enter the cooling-off window"],
    ])("rejects a cooling-off window of '%s' (AC-5)", async (value, error) => {
        const user = userEvent.setup();
        renderScreen();
        await user.click(radio(/Scheduled Deletion/));
        await retype(user, "Cooling-off window", value);
        await user.click(save());
        expect(await screen.findByText(error)).toBeVisible();
        expect(screen.getByLabelText("Cooling-off window")).toBeInvalid();
    });

    it("does not let a hidden cooling-off value block saving (AC-5)", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.click(radio(/Scheduled Deletion/));
        await retype(user, "Cooling-off window", "0");
        await user.click(radio(/Immediate Anonymization/));
        await user.click(box("CSV"));
        await saveAndSettle(user);
        // The bad value is gone, not waiting behind the other choice.
        await user.click(radio(/Scheduled Deletion/));
        expect(screen.getByLabelText("Cooling-off window")).toHaveValue("30");
    });

    it("asks before unsaved changes are lost, and only then (AC-6)", async () => {
        const user = userEvent.setup();
        renderScreen();
        const link = screen.getByRole("link", { name: "Sessions" });

        await retype(user, "Audit Logs", "9");
        await user.click(link);
        const dialog = await screen.findByRole("alertdialog", {
            name: "Discard changes?",
        });
        expect(push).not.toHaveBeenCalled();
        await user.click(
            within(dialog).getByRole("button", { name: "Discard" }),
        );
        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/settings/sessions"),
        );
    });

    it("does not ask when nothing has changed (AC-6)", async () => {
        const user = userEvent.setup();
        renderScreen();
        const link = screen.getByRole("link", { name: "Sessions" });
        // jsdom cannot navigate; this only stops its "not implemented" notice.
        link.addEventListener("click", event => event.preventDefault());
        await user.click(link);
        expect(screen.queryByText("Discard changes?")).toBeNull();
    });
});
