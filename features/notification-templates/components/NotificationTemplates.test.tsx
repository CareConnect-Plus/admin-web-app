import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notFoundPage } from "@/features/patients/components/patients.test-utils";
import type { Permission } from "@/features/permissions/types";
import { renderTenants } from "@/features/tenants/components/tenants.test-utils";
import { notify } from "@/lib/notify";
import { moduleApi } from "@/lib/test/moduleApi";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { toTemplateType } from "../templateTypes";
import { NotificationTemplatesScreen } from "./NotificationTemplatesScreen";
import { EditTemplateScreen, TemplateFormScreen } from "./TemplateFormScreen";

// covers: spec 0026 AC-9 to AC-18, Figma 4604:122373 (filled), 4604:122338
// (empty), 4604:122490 (preview), 4604:122526 (create) and 4604:122662 (edit)

const push = vi.fn();
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));

// The switch for the rule the backend has not confirmed (AC-10).
const rule = vi.hoisted(() => ({ on: false }));
vi.mock("@/features/notification-templates/types", () => ({
    get NEWEST_IS_LAST_UPDATED() {
        return rule.on;
    },
}));

const SUPER_ADMIN = stubAdminUser("platform@careconnect.test");
const READ_ONLY: Permission[] = ["SYSTEM_CONFIGURATION.read"];
const api = moduleApi("/notification-templates", "sys");

async function renderIt(
    ui: React.ReactNode,
    {
        permissions,
        url = "",
    }: { permissions?: Permission[]; url?: string } = {},
) {
    const user = await renderTenants(ui, { search: url, permissions });
    await waitFor(() =>
        expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
    );
    return user;
}

const button = (name: string) => screen.getByRole("button", { name });
const cards = () =>
    screen
        .getAllByRole("article")
        .map(card => within(card).getByRole("heading").textContent);

beforeEach(() => {
    push.mockClear();
    rule.on = false;
});
afterEach(() => {
    vi.restoreAllMocks();
    server.events.removeAllListeners();
});

describe("NotificationTemplatesScreen", () => {
    it("shows every template, then one type under its tab", async () => {
        const user = await renderIt(<NotificationTemplatesScreen />);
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
        const user = await renderIt(<NotificationTemplatesScreen />);
        await user.click(button("Preview Subscription expiry"));
        const sheet = screen.getByRole("dialog");
        expect(sheet).toHaveTextContent(
            "Review how the subscription expiry email looks with sample tenant data.",
        );
        await within(sheet).findByText(/Hi Bright Care team,/);
        expect(sheet).toHaveTextContent("expires on 31 January 2027");
        expect(sheet).not.toHaveTextContent("{{");
    });

    it("shows the preview the API sends, or its failure", async () => {
        const path = "*/sys/notification-templates/:id/preview";
        server.use(
            http.get(path, () =>
                HttpResponse.json({ subject: "From the API", body: null }),
            ),
        );
        const user = await renderIt(<NotificationTemplatesScreen />);
        await user.click(button("Preview Invitation"));
        expect(await screen.findByText("From the API")).toBeInTheDocument();
        expect(screen.getByText("No message written yet.")).toBeInTheDocument();
        await user.click(button("Close"));

        api.failWith("get", "/:id/preview", 400);
        await user.click(button("Preview Suspension"));
        expect(
            await screen.findByText("We could not load the preview"),
        ).toBeInTheDocument();
    });

    it("shows a failed load with Retry, not the empty state", async () => {
        api.failWith("get", "", 400);
        await renderIt(<NotificationTemplatesScreen />);
        expect(
            screen.getByText("Could not load the templates"),
        ).toBeInTheDocument();
        expect(
            screen.queryByText("No notification templates yet"),
        ).not.toBeInTheDocument();
    });

    it("filters by the date updated, both ends included", async () => {
        const [first, ...rest] = getMockStore().templates;
        getMockStore().templates = [
            { ...first, updatedAt: "2026-12-24T09:00:00Z" },
            ...rest,
        ];
        const range = "?updated=2026-12-23_2026-12-24";
        await renderIt(<NotificationTemplatesScreen />, { url: range });
        expect(cards()).toEqual(["Invitation"]);
    });

    it("shows ten templates to a page", async () => {
        const [first] = getMockStore().templates;
        getMockStore().templates = Array.from({ length: 11 }, (_, i) => ({
            ...first,
            id: `many-${i + 1}`,
            name: `Template ${i + 1}`,
        }));
        const user = await renderIt(<NotificationTemplatesScreen />);
        expect(cards()).toHaveLength(10);
        await user.click(button("Next"));
        await waitFor(() => expect(cards()).toEqual(["Template 11"]));
    });

    it("lets a reader preview but not create or edit", async () => {
        await renderIt(<NotificationTemplatesScreen />, {
            permissions: READ_ONLY,
        });
        expect(button("Preview Invitation")).toBeInTheDocument();
        expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });

    it("shows the empty state", async () => {
        getMockStore().templates = [];
        await renderIt(<NotificationTemplatesScreen />);
        expect(
            screen.getByText("No notification templates yet"),
        ).toBeInTheDocument();
        expect(
            screen.getAllByRole("link", { name: "Create a Template" }),
        ).toHaveLength(2);
    });
});

describe("the templates in use", () => {
    const without = (type: string) => {
        const store = getMockStore();
        store.templates = store.templates.filter(t => t.type !== type);
    };
    const notice =
        "No email is sent for Suspension, because there is no template.";

    it("names a type with no template, and links a writer to create it", async () => {
        without("SUSPENSION");
        await renderIt(<NotificationTemplatesScreen />);
        expect(screen.getByText(notice)).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Create Suspension template" }),
        ).toHaveAttribute(
            "href",
            "/notification-templates/new?type=SUSPENSION",
        );
    });

    it("gives a reader the notice without the link", async () => {
        without("SUSPENSION");
        await renderIt(<NotificationTemplatesScreen />, {
            permissions: READ_ONLY,
        });
        expect(screen.getByText(notice)).toBeInTheDocument();
        expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });

    it("names every type above the empty state (AC-11)", async () => {
        getMockStore().templates = [];
        await renderIt(<NotificationTemplatesScreen />);
        expect(
            screen.getByText(
                "No email is sent for Invitation, Subscription expiry, Suspension and Rate change, because there is no template.",
            ),
        ).toBeInTheDocument();
    });

    it("claims no missing email when the templates did not load (AC-11)", async () => {
        api.failWith("get", "", 403, "ACCESS_DENIED");
        await renderIt(<NotificationTemplatesScreen />);
        expect(screen.queryByText(/No email is sent/)).not.toBeInTheDocument();
        expect(
            screen.queryByText("No notification templates yet"),
        ).not.toBeInTheDocument();
    });

    it("names the template a new one replaces, with the rule on (AC-12, AC-13)", async () => {
        rule.on = true;
        const user = await renderIt(<TemplateFormScreen type="SUSPENSION" />);
        expect(
            await screen.findByText(
                "Suspension is in use for this type. Creating this template replaces it.",
            ),
        ).toBeInTheDocument();
        await user.type(screen.getByLabelText("Template Name"), "Paused");
        await user.type(screen.getByLabelText("Subject Line"), "Paused");
        await user.type(screen.getByLabelText("Body Content"), "Hello");
        await user.click(button("Create Template"));
        expect(await screen.findByRole("alertdialog")).toHaveTextContent(
            "Suspension emails will use Paused in place of Suspension.",
        );
    });

    it("shows the badge only with the rule on", async () => {
        await renderIt(<NotificationTemplatesScreen />);
        expect(screen.queryByText("In use")).not.toBeInTheDocument();
        cleanup();
        rule.on = true;
        await renderIt(<NotificationTemplatesScreen />);
        expect(screen.getAllByText("In use")).toHaveLength(4);
    });

    it("says on the edit form that the template is in use, with the rule on", async () => {
        rule.on = true;
        await renderIt(<EditTemplateScreen id="stub-template-expiry" />);
        expect(
            await screen.findByText(/This template is in use/),
        ).toBeInTheDocument();
    });
});

describe("TemplateFormScreen", () => {
    async function fillIn(user: Awaited<ReturnType<typeof renderIt>>) {
        await user.type(screen.getByLabelText("Template Name"), "Paused");
        await user.type(screen.getByLabelText("Subject Line"), "Paused");
        await user.type(screen.getByLabelText("Body Content"), "Hello");
    }

    it("warns that an email stops, and keeps the form on Cancel", async () => {
        const saves = api.recordSaves();
        const user = await renderIt(
            <EditTemplateScreen id="stub-template-suspension" />,
        );
        await user.click(
            screen.getByRole("combobox", { name: "Notification Type" }),
        );
        await user.click(
            await screen.findByRole("option", { name: "Rate change" }),
        );
        await user.click(button("Save Changes"));
        const question = await screen.findByRole("alertdialog");
        expect(question).toHaveTextContent("Change which emails are sent?");
        expect(question).toHaveTextContent(
            "Suspension emails will stop, because no other template has that type.",
        );
        await user.click(within(question).getByText("Cancel"));
        await waitFor(() => expect(button("Save Changes")).toBeEnabled());
        expect(saves).toEqual([]);
        expect(push).not.toHaveBeenCalled();
    });

    it("saves once when the question is confirmed (AC-13)", async () => {
        const saves = api.recordSaves();
        const user = await renderIt(<TemplateFormScreen type="SUSPENSION" />);
        await fillIn(user);
        await user.click(button("Create Template"));
        await screen.findByRole("alertdialog");
        expect(saves).toEqual([]);
        await user.click(button("Save and use it"));
        await waitFor(() => expect(push).toHaveBeenCalledOnce());
        expect(saves).toEqual(["POST "]);
    });

    it("chooses a type only from a known ?type= (AC-11)", () => {
        expect(toTemplateType("SUSPENSION")).toBe("SUSPENSION");
        for (const bad of ["NOPE", "", undefined, ["SUSPENSION"], "toString"])
            expect(toTemplateType(bad)).toBeNull();
    });

    it("previews text that is not saved with example values (AC-15)", async () => {
        const user = await renderIt(
            <EditTemplateScreen id="stub-template-expiry" />,
        );
        const body = screen.getByLabelText("Body Content");
        await user.clear(body);
        await user.type(
            body,
            "For {{{{organization_name}} on {{{{renewal_date}}",
        );
        await user.click(button("Preview"));
        expect(await screen.findByRole("dialog")).toHaveTextContent(
            "For Bright Care on 31 January 2027",
        );
    });

    it("keeps the form and shows the server's words when it refuses (AC-14)", async () => {
        api.failWith("put", "/:id", 400, "UNKNOWN_MERGE_FIELD", "Bad field.");
        const error = vi.spyOn(notify, "error");
        const user = await renderIt(
            <EditTemplateScreen id="stub-template-expiry" />,
        );
        await user.type(screen.getByLabelText("Template Name"), " new");
        await user.click(button("Save Changes"));
        await waitFor(() => expect(error).toHaveBeenCalledWith("Bad field."));
        expect(screen.getByLabelText("Template Name")).toHaveValue(
            "Subscription expiry new",
        );
        expect(push).not.toHaveBeenCalled();
    });

    it("counts an edit that went through as saved, and sends nothing (AC-16)", async () => {
        const saves = api.recordSaves();
        const user = await renderIt(
            <EditTemplateScreen id="stub-template-expiry" />,
        );
        await user.type(screen.getByLabelText("Template Name"), " new");
        const store = getMockStore();
        store.templates = store.templates.map(t =>
            t.id === "stub-template-expiry"
                ? { ...t, name: "Subscription expiry new" }
                : t,
        );
        await user.click(button("Save Changes"));
        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/notification-templates"),
        );
        expect(saves).toEqual([]);
    });

    it("saves nothing when the templates cannot be read again", async () => {
        const saves = api.recordSaves();
        const error = vi.spyOn(notify, "error");
        const user = await renderIt(<TemplateFormScreen type="SUSPENSION" />);
        await fillIn(user);
        api.failWith("get", "", 400);
        await user.click(button("Create Template"));
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Nothing was saved",
                "We could not check which templates are in use. Try again.",
            ),
        );
        expect(saves).toEqual([]);
    });

    it("finds a new template whose answer was lost, and saves it once", async () => {
        getMockStore().templates = [];
        api.loseAnswer("post", "");
        const saves = api.recordSaves();
        const error = vi.spyOn(notify, "error");
        const user = await renderIt(<TemplateFormScreen type="SUSPENSION" />);
        await fillIn(user);
        await user.click(button("Create Template"));
        await waitFor(() => expect(error).toHaveBeenCalled());
        getMockStore().templates = [
            {
                id: "arrived",
                type: "SUSPENSION",
                name: "Paused",
                subject: "Paused",
                body: "Hello",
                updatedByName: null,
                updatedAt: null,
            },
        ];
        await waitFor(() => expect(button("Create Template")).toBeEnabled());
        await user.click(button("Create Template"));
        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/notification-templates"),
        );
        expect(saves).toEqual(["POST "]);
    });

    it("creates a template, with fields placed at the cursor", async () => {
        const user = await renderIt(<TemplateFormScreen />);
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

        expect(
            screen.getByText(
                "This type already has a template. The new one will be used in its place.",
            ),
        ).toBeInTheDocument();
        await user.click(button("Create Template"));
        expect(await screen.findByRole("alertdialog")).toHaveTextContent(
            "Suspension emails will use Paused from now on.",
        );
        await user.click(button("Save and use it"));
        await waitFor(
            () => expect(push).toHaveBeenCalledWith("/notification-templates"),
            { timeout: 3000 },
        );
    });

    it("refuses an unknown or broken merge field", async () => {
        const user = await renderIt(
            <EditTemplateScreen id="stub-template-expiry" />,
        );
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
        const user = await renderIt(
            <EditTemplateScreen id="stub-template-expiry" />,
        );
        const name = screen.getByLabelText("Template Name");
        await user.clear(name);
        await user.type(name, "Renewal reminder");
        await user.click(button("Save Changes"));
        await waitFor(
            () => expect(push).toHaveBeenCalledWith("/notification-templates"),
            { timeout: 3000 },
        );
        cleanup();

        await renderIt(<NotificationTemplatesScreen />);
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

    it("opens the edit form filled in, with nothing to save yet", async () => {
        await renderIt(<EditTemplateScreen id="stub-template-expiry" />);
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

    it("asks when someone else changed it, and Reload shows theirs", async () => {
        const saves = api.recordSaves();
        const user = await renderIt(
            <EditTemplateScreen id="stub-template-expiry" />,
        );
        await user.type(screen.getByLabelText("Template Name"), " mine");
        const store = getMockStore();
        store.templates = store.templates.map(t => ({ ...t, name: "Theirs" }));
        await user.click(button("Save Changes"));
        await user.click(await screen.findByRole("button", { name: "Reload" }));
        await waitFor(() =>
            expect(screen.getByLabelText("Template Name")).toHaveValue(
                "Theirs",
            ),
        );
        expect(saves).toEqual([]);
        expect(push).not.toHaveBeenCalled();
    });

    it("stays on the page when the answer is lost, and saves once", async () => {
        api.loseAnswer("put", "/:id");
        const saves = api.recordSaves();
        const error = vi.spyOn(notify, "error");
        const user = await renderIt(
            <EditTemplateScreen id="stub-template-expiry" />,
        );
        await user.type(screen.getByLabelText("Template Name"), " new");
        await user.click(button("Save Changes"));
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                expect.any(String),
            ),
        );
        expect(saves).toEqual(["PUT /stub-template-expiry"]);
        expect(screen.getByLabelText("Template Name")).toHaveValue(
            "Subscription expiry new",
        );
        expect(push).not.toHaveBeenCalled();
    });

    it("is the not found page for an unknown id", async () => {
        await renderTenants(<EditTemplateScreen id="nope" />);
        expect(await notFoundPage()).toBeInTheDocument();
    });
});
