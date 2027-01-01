import { screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { notify } from "@/lib/notify";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import {
    button,
    renderTenants,
    tenantNow,
    TENANTS_URL,
} from "./tenants.test-utils";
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
});
