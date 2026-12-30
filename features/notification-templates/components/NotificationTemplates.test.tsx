import { configureStore } from "@reduxjs/toolkit";
import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import {
    EMPTY_TEMPLATES_STUB,
    setTemplatesStub,
    TEMPLATES_STUB,
} from "@/features/notification-templates/stubs/notificationTemplates";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { NotificationTemplatesScreen } from "./NotificationTemplatesScreen";
import { EditTemplateScreen, TemplateFormScreen } from "./TemplateFormScreen";

// covers: spec 0026 AC-6 to AC-10, Figma 4604:122373 (filled), 4604:122338
// (empty), 4604:122490 (preview), 4604:122526 (create) and 4604:122662 (edit)

const push = vi.fn();
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));

const SUPER_ADMIN = stubAdminUser("platform@careconnect.test");
const READ_ONLY: AdminUser = {
    ...SUPER_ADMIN,
    permissions: ["SYSTEM_CONFIGURATION.read"],
};

function renderIt(ui: React.ReactNode, admin = SUPER_ADMIN, url = "") {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(admin));
    render(
        <NuqsTestingAdapter hasMemory searchParams={url}>
            <TestProviders store={store}>{ui}</TestProviders>
        </NuqsTestingAdapter>,
    );
    return userEvent.setup();
}

const button = (name: string) => screen.getByRole("button", { name });
const cards = () =>
    screen
        .getAllByRole("article")
        .map(card => within(card).getByRole("heading").textContent);

beforeEach(() => {
    setTemplatesStub(TEMPLATES_STUB);
    push.mockClear();
});

describe("NotificationTemplatesScreen", () => {
    it("shows every template, then one type under its tab", async () => {
        const user = renderIt(<NotificationTemplatesScreen />);
        expect(cards()).toEqual([
            "Invitation",
            "Subscription expiry",
            "Suspension",
            "Rate change",
        ]);
        expect(
            screen.getByRole("link", { name: "Edit Template Suspension" }),
        ).toHaveAttribute(
            "href",
            "/notification-templates/edit/stub-template-suspension",
        );
        await user.click(screen.getByRole("tab", { name: "Rate change" }));
        await waitFor(() => expect(cards()).toEqual(["Rate change"]));
    });

    it("previews the email with sample data in place of the fields", async () => {
        const user = renderIt(<NotificationTemplatesScreen />);
        await user.click(button("Preview Subscription expiry"));
        const sheet = screen.getByRole("dialog");
        expect(sheet).toHaveTextContent(
            "Review how the subscription expiry email looks with sample tenant data.",
        );
        expect(sheet).toHaveTextContent("Hi Bright Care team,");
        expect(sheet).toHaveTextContent("expires on 31 January 2027");
        expect(sheet).not.toHaveTextContent("{{");
    });

    it("filters by the date updated, both ends included", () => {
        const [first, ...rest] = TEMPLATES_STUB;
        setTemplatesStub([
            { ...first, updatedAt: "2026-12-24T09:00:00Z" },
            ...rest,
        ]);
        const range = "?updated=2026-12-23_2026-12-24";
        renderIt(<NotificationTemplatesScreen />, SUPER_ADMIN, range);
        expect(cards()).toEqual(["Invitation"]);
    });

    it("shows ten templates to a page", async () => {
        setTemplatesStub(
            Array.from({ length: 11 }, (_, i) => ({
                ...TEMPLATES_STUB[0],
                id: `many-${i + 1}`,
                name: `Template ${i + 1}`,
            })),
        );
        const user = renderIt(<NotificationTemplatesScreen />);
        expect(cards()).toHaveLength(10);
        await user.click(button("Next"));
        await waitFor(() => expect(cards()).toEqual(["Template 11"]));
    });

    it("lets a reader preview but not create or edit", () => {
        renderIt(<NotificationTemplatesScreen />, READ_ONLY);
        expect(button("Preview Invitation")).toBeInTheDocument();
        expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });

    it("shows the empty state", () => {
        setTemplatesStub(EMPTY_TEMPLATES_STUB);
        renderIt(<NotificationTemplatesScreen />);
        expect(
            screen.getByText("No notification templates yet"),
        ).toBeInTheDocument();
        expect(
            screen.getAllByRole("link", { name: "Create a Template" }),
        ).toHaveLength(2);
    });
});

describe("TemplateFormScreen", () => {
    it("creates a template, with fields placed at the cursor", async () => {
        const user = renderIt(<TemplateFormScreen />);
        expect(button("Preview")).toHaveAttribute("aria-disabled", "true");
        expect(button("Create Template")).toHaveAttribute(
            "aria-disabled",
            "true",
        );

        await user.click(
            screen.getByRole("combobox", { name: "Notification Type" }),
        );
        await user.click(
            await screen.findByRole("option", { name: "Suspension" }),
        );
        await user.type(screen.getByLabelText("Template Name"), "Paused");

        // Nothing used yet, so the first field goes to the body.
        await user.click(button("Insert {{renewal_date}}"));
        const body = screen.getByLabelText("Body Content");
        await waitFor(() => expect(body).toHaveValue("{{renewal_date}}"));

        const subject = screen.getByLabelText("Subject Line");
        await user.type(subject, "Hi !", {});
        (subject as HTMLInputElement).setSelectionRange(3, 3);
        await user.click(button("Insert {{organization_name}}"));
        await waitFor(() =>
            expect(subject).toHaveValue("Hi {{organization_name}}!"),
        );
        expect(subject).toHaveFocus();

        await user.click(button("Create Template"));
        await waitFor(
            () => expect(push).toHaveBeenCalledWith("/notification-templates"),
            { timeout: 3000 },
        );
    });

    it("refuses an unknown or broken merge field", async () => {
        const user = renderIt(<EditTemplateScreen id="stub-template-expiry" />);
        const subject = screen.getByLabelText("Subject Line");
        for (const text of ["Hi {{{{first_name}}", "Hi {{{{renewal_date"]) {
            await user.clear(subject);
            await user.type(subject, text);
            await user.click(button("Save Changes"));
            expect(
                await screen.findByText(
                    "Use only {{organization_name}} and {{renewal_date}}",
                ),
            ).toBeInTheDocument();
        }
        expect(push).not.toHaveBeenCalled();
    });

    it("saves changes to the same template", async () => {
        const user = renderIt(<EditTemplateScreen id="stub-template-expiry" />);
        const name = screen.getByLabelText("Template Name");
        await user.clear(name);
        await user.type(name, "Renewal reminder");
        await user.click(button("Save Changes"));
        await waitFor(
            () => expect(push).toHaveBeenCalledWith("/notification-templates"),
            { timeout: 3000 },
        );
        cleanup();

        renderIt(<NotificationTemplatesScreen />);
        expect(cards()).toEqual([
            "Invitation",
            "Renewal reminder",
            "Suspension",
            "Rate change",
        ]);
        expect(
            screen.getByText(`Last updated by ${SUPER_ADMIN.fullName}`),
        ).toBeInTheDocument();
    });

    it("opens the edit form filled in, with nothing to save yet", () => {
        renderIt(<EditTemplateScreen id="stub-template-expiry" />);
        expect(
            screen.getByText(
                "Update the reminder sent before a tenant’s subscription expires.",
            ),
        ).toBeInTheDocument();
        expect(screen.getByLabelText("Template Name")).toHaveValue(
            "Subscription expiry",
        );
        expect(button("Save Changes")).toHaveAttribute("aria-disabled", "true");
    });
});
