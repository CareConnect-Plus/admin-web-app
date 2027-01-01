import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { notFoundPage } from "@/features/patients/components/patients.test-utils";
import { notify } from "@/lib/notify";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import {
    button,
    goTo,
    Pages,
    renderTenants,
    tenantNow,
    TENANTS_URL,
} from "./tenants.test-utils";
import { TenantDetailScreen } from "./TenantDetailScreen";
import { EditTenantScreen, TenantFormScreen } from "./TenantFormScreen";

// covers: spec 0029, Figma 4604:118569 (empty) and 4604:118629 (filled)

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));

const success = vi.spyOn(notify, "success");
const failure = vi.spyOn(notify, "error");

const box = (name: string) => screen.getByRole("textbox", { name });

async function fill(user: UserEvent, subdomain: string) {
    await user.type(box("Organization Name"), "Hope Care");
    await user.click(screen.getByLabelText("Organization Type"));
    await user.click(await screen.findByRole("option", { name: "Nursing" }));
    await user.type(box("Subdomain"), subdomain);
    await user.type(box("Full Name"), "Samuel Afolabi");
    await user.type(box("Email Address"), "samuel@hopecare.test");
    await user.type(box("Phone Number"), "0706 789 0123");
    await user.click(
        await screen.findByRole("radio", { name: /Professional plan/ }),
    );
}

beforeEach(() => {
    push.mockClear();
    success.mockClear();
    failure.mockClear();
});

describe("Provision New Tenant", () => {
    it("waits for every field, then adds an inactive tenant first", async () => {
        const user = await renderTenants(<TenantFormScreen />);
        expect(button("Provision Tenant")).toHaveAttribute(
            "aria-disabled",
            "true",
        );

        await fill(user, "Hope-Care");
        await user.click(button("Provision Tenant"));

        await waitFor(() => expect(push).toHaveBeenCalledWith("/tenants"));
        expect(getMockStore().tenants).toHaveLength(51);
        expect(getMockStore().tenants[0].tenant).toMatchObject({
            reference: "Ten-1006",
            name: "Hope Care",
            organizationType: "NURSING",
            subdomain: "hope-care",
            contactPhone: "+2347067890123",
            planCode: "PROFESSIONAL",
            status: "INACTIVE",
        });
        expect(success).toHaveBeenCalledWith(
            "Tenant provisioned successfully!",
            "Hope Care has been successfully added to CareConnect. An invitation link has been sent to the primary contact.",
        );
    });

    it("keeps you on the form when the subdomain is in use", async () => {
        const user = await renderTenants(<TenantFormScreen />);
        await fill(user, "bright-care");
        await user.click(button("Provision Tenant"));

        expect(
            await screen.findByText("Another tenant uses this subdomain"),
        ).toBeVisible();
        expect(push).not.toHaveBeenCalled();
        expect(getMockStore().tenants).toHaveLength(50);
        expect(failure).not.toHaveBeenCalled();
        expect(box("Organization Name")).toHaveValue("Hope Care");
    });

    it("refuses a subdomain and a phone number that cannot work", async () => {
        const user = await renderTenants(<TenantFormScreen />);
        await fill(user, "hope care");
        await user.clear(box("Phone Number"));
        await user.type(box("Phone Number"), "123");
        await user.click(button("Provision Tenant"));

        expect(
            await screen.findByText("Use only letters, numbers and hyphens"),
        ).toBeVisible();
        expect(
            screen.getByText("Enter the 10 digits after +234"),
        ).toBeVisible();
        expect(push).not.toHaveBeenCalled();
    });
});

describe("when provisioning cannot go ahead", () => {
    it("shows any other refusal as a toast and keeps the form", async () => {
        server.use(
            http.post(`${TENANTS_URL}/provision`, () =>
                HttpResponse.json(
                    { error: "EMAIL_IN_USE", message: "That email is taken." },
                    { status: 409 },
                ),
            ),
        );
        const user = await renderTenants(<TenantFormScreen />);
        await fill(user, "hope-care");
        await user.click(button("Provision Tenant"));

        await waitFor(() =>
            expect(failure).toHaveBeenCalledWith(
                "Tenant not provisioned",
                "That email is taken.",
            ),
        );
        expect(failure).toHaveBeenCalledTimes(1);
        expect(push).not.toHaveBeenCalled();
        expect(box("Organization Name")).toHaveValue("Hope Care");
    });

    it("asks to look in the list first when the answer is lost", async () => {
        server.use(
            http.post(`${TENANTS_URL}/provision`, () => HttpResponse.error()),
        );
        const user = await renderTenants(<TenantFormScreen />);
        await fill(user, "hope-care");
        await user.click(button("Provision Tenant"));
        await waitFor(() =>
            expect(failure).toHaveBeenCalledWith(
                "Tenant not confirmed",
                expect.stringContaining("Look for it in the tenant list"),
            ),
        );
    });

    it("says why there are no plans to choose from", async () => {
        await renderTenants(<TenantFormScreen />, {
            permissions: ["TENANT_MANAGEMENT.read", "TENANT_MANAGEMENT.write"],
        });
        expect(
            screen.getByText(
                "You need access to Subscription and Billing to choose a plan.",
            ),
        ).toBeVisible();
    });

    it("offers active plans only", async () => {
        await renderTenants(<TenantFormScreen />);
        expect(await screen.findAllByRole("radio")).toHaveLength(3);
        expect(screen.queryByText(/Legacy/)).toBeNull();
    });
});

describe("Edit Tenant Record", () => {
    it("starts from the record, leaves the plan out and saves a change", async () => {
        const user = await renderTenants(
            <EditTenantScreen tenantId="stub-Ten-1005" />,
        );

        expect(await screen.findByLabelText("Phone Number")).toHaveValue(
            "801 234 5678",
        );
        expect(screen.queryByRole("radio")).not.toBeInTheDocument();
        expect(button("Save Changes")).toHaveAttribute("aria-disabled", "true");

        await user.clear(box("Full Name"));
        await user.type(box("Full Name"), "Ada Obi");
        await user.click(button("Save Changes"));

        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/tenants/stub-Ten-1005"),
        );
        expect(tenantNow(1005).tenant).toMatchObject({
            contactName: "Ada Obi",
            // Its own subdomain does not count as taken.
            subdomain: "lagos-homecare",
            contactPhone: "+2348012345678",
        });
    });

    it("asks about someone else's change, and keeps it on Save anyway", async () => {
        const user = await renderTenants(
            <EditTenantScreen tenantId="stub-Ten-1005" />,
        );
        await screen.findByLabelText("Phone Number");
        tenantNow(1005).tenant.contactName = "Ada Obi";
        await user.type(box("Organization Name"), " Ltd");
        await user.click(button("Save Changes"));
        await screen.findByRole("alertdialog");
        expect(push).not.toHaveBeenCalled();
        await user.click(button("Save anyway"));

        await waitFor(() => expect(push).toHaveBeenCalled());
        expect(tenantNow(1005).tenant).toMatchObject({
            name: "Lagos HomeCare Specialists Ltd",
            contactName: "Ada Obi",
        });
    });

    it("shows the other version after Reload", async () => {
        const user = await renderTenants(
            <EditTenantScreen tenantId="stub-Ten-1005" />,
        );
        await screen.findByLabelText("Phone Number");
        tenantNow(1005).tenant.contactName = "Ada Obi";
        await user.type(box("Organization Name"), " Ltd");
        await user.click(button("Save Changes"));
        await user.click(await screen.findByRole("button", { name: "Reload" }));

        await waitFor(() => expect(box("Full Name")).toHaveValue("Ada Obi"));
        expect(box("Organization Name")).toHaveValue(
            "Lagos HomeCare Specialists",
        );
        expect(push).not.toHaveBeenCalled();
    });

    it("saves an old record with no phone, and sends none", async () => {
        Object.assign(tenantNow(1005).tenant, {
            contactPhone: null,
            organizationType: null,
        });
        const bodies: unknown[] = [];
        server.events.on("request:start", async ({ request }) => {
            if (request.method === "PUT")
                bodies.push(await request.clone().json());
        });
        const user = await renderTenants(
            <EditTenantScreen tenantId="stub-Ten-1005" />,
        );
        await screen.findByLabelText("Phone Number");
        await user.type(box("Organization Name"), " Ltd");
        await user.click(button("Save Changes"));

        await waitFor(() => expect(push).toHaveBeenCalled());
        server.events.removeAllListeners();
        expect(bodies).toHaveLength(1);
        expect(bodies[0]).not.toHaveProperty("contactPhone");
        expect(bodies[0]).not.toHaveProperty("organizationType");
    });

    it("will not clear a phone it had", async () => {
        const user = await renderTenants(
            <EditTenantScreen tenantId="stub-Ten-1005" />,
        );
        await screen.findByLabelText("Phone Number");
        await user.clear(box("Phone Number"));
        expect(button("Save Changes")).toHaveAccessibleDescription(
            "Fill in every needed field first",
        );
    });

    it("sends an unusual phone back exactly as it came", async () => {
        tenantNow(1005).tenant.contactPhone = "+44 20 7946 0958";
        const user = await renderTenants(
            <EditTenantScreen tenantId="stub-Ten-1005" />,
        );
        await screen.findByLabelText("Phone Number");
        await user.type(box("Organization Name"), " Ltd");
        await user.click(button("Save Changes"));
        await waitFor(() => expect(push).toHaveBeenCalled());
        expect(tenantNow(1005).tenant.contactPhone).toBe("+44 20 7946 0958");
    });

    it("has no form for a deactivated tenant", async () => {
        await renderTenants(<EditTenantScreen tenantId="stub-Ten-1002" />);
        expect(
            await screen.findByText("This record can no longer change"),
        ).toBeVisible();
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(
            screen.getByRole("link", { name: "View tenant" }),
        ).toHaveAttribute("href", "/tenants/stub-Ten-1002");
    });
});

// covers: spec 0029 AC-5, AC-11, AC-13, AC-18
describe("when an edit cannot be saved", () => {
    async function rename() {
        const user = await renderTenants(
            <EditTenantScreen tenantId="stub-Ten-1005" />,
        );
        await screen.findByLabelText("Phone Number");
        await user.type(box("Organization Name"), " Ltd");
        return user;
    }

    it("saves nothing when the record cannot be read again", async () => {
        const user = await rename();
        server.use(http.get(`${TENANTS_URL}/:id`, () => HttpResponse.error()));
        await user.click(button("Save Changes"));

        await waitFor(() =>
            expect(failure).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(push).not.toHaveBeenCalled();
        expect(tenantNow(1005).tenant.name).toBe("Lagos HomeCare Specialists");
        expect(box("Organization Name")).toHaveValue(
            "Lagos HomeCare Specialists Ltd",
        );
    });

    it("only offers Reload once deactivated, which ends the form", async () => {
        const user = await rename();
        tenantNow(1005).tenant.status = "DEACTIVATED";
        await user.click(button("Save Changes"));

        await screen.findByRole("alertdialog");
        expect(
            screen.queryByRole("button", { name: "Save anyway" }),
        ).toBeNull();
        await user.click(button("Reload"));
        expect(
            await screen.findByText("This record can no longer change"),
        ).toBeVisible();
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(tenantNow(1005).tenant.name).toBe("Lagos HomeCare Specialists");
    });

    it("goes back to what was typed when the question is closed", async () => {
        const user = await rename();
        tenantNow(1005).tenant.contactName = "Ada Obi";
        await user.click(button("Save Changes"));
        await screen.findByRole("alertdialog");
        await user.keyboard("{Escape}");

        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(box("Organization Name")).toHaveValue(
            "Lagos HomeCare Specialists Ltd",
        );
        expect(push).not.toHaveBeenCalled();
        expect(tenantNow(1005).tenant.name).toBe("Lagos HomeCare Specialists");
    });

    it("says beside the field that a subdomain is in use", async () => {
        const user = await renderTenants(
            <EditTenantScreen tenantId="stub-Ten-1005" />,
        );
        await screen.findByLabelText("Phone Number");
        await user.clear(box("Subdomain"));
        await user.type(box("Subdomain"), "bright-care");
        await user.click(button("Save Changes"));

        await waitFor(() =>
            expect(box("Subdomain")).toHaveAccessibleDescription(
                /Another tenant uses this subdomain/,
            ),
        );
        expect(box("Subdomain")).toBeInvalid();
        expect(failure).not.toHaveBeenCalled();
        expect(push).not.toHaveBeenCalled();
    });

    it("shows any other refusal as one toast and keeps the form", async () => {
        server.use(
            http.put(`${TENANTS_URL}/:id`, () =>
                HttpResponse.json(
                    { error: "NOPE", message: "Not today." },
                    { status: 409 },
                ),
            ),
        );
        const user = await rename();
        await user.click(button("Save Changes"));

        await waitFor(() =>
            expect(failure).toHaveBeenCalledWith(
                "Tenant not updated",
                "Not today.",
            ),
        );
        expect(failure).toHaveBeenCalledTimes(1);
        expect(push).not.toHaveBeenCalled();
        expect(box("Organization Name")).toHaveValue(
            "Lagos HomeCare Specialists Ltd",
        );
    });

    it("opens on a change made before it, and does not ask about it", async () => {
        const user = await renderTenants(
            <Pages
                pages={{
                    tenant: <TenantDetailScreen tenantId="stub-Ten-1005" />,
                    edit: <EditTenantScreen tenantId="stub-Ten-1005" />,
                }}
            />,
        );
        await screen.findByText("Amina Okafor");
        tenantNow(1005).tenant.contactName = "Ada Obi";
        await goTo("edit");

        expect(
            await screen.findByRole("textbox", { name: "Full Name" }),
        ).toHaveValue("Ada Obi");
        await user.type(box("Organization Name"), " Ltd");
        await user.click(button("Save Changes"));
        await waitFor(() => expect(push).toHaveBeenCalled());
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("is not found for a tenant that does not exist", async () => {
        await renderTenants(<EditTenantScreen tenantId="nope" />);
        expect(await notFoundPage()).toBeVisible();
    });
});
