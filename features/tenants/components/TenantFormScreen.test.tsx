import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import {
    readTenantsStub,
    setTenantsStub,
    TENANTS_STUB,
} from "@/features/tenants/stubs/tenants";
import { notify } from "@/lib/notify";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { EditTenantScreen, TenantFormScreen } from "./TenantFormScreen";

// covers: spec 0029, Figma 4604:118569 (empty) and 4604:118629 (filled)

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));

const success = vi.spyOn(notify, "success");

function renderForm(form: React.ReactNode) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser("platform@careconnect.test")));
    render(<TestProviders store={store}>{form}</TestProviders>);
    return userEvent.setup();
}

const box = (name: string) => screen.getByRole("textbox", { name });
const button = (name: string) => screen.getByRole("button", { name });

async function fill(user: UserEvent, subdomain: string) {
    await user.type(box("Organization Name"), "Hope Care");
    await user.click(screen.getByLabelText("Organization Type"));
    await user.click(await screen.findByRole("option", { name: "Nursing" }));
    await user.type(box("Subdomain"), subdomain);
    await user.type(box("Full Name"), "Samuel Afolabi");
    await user.type(box("Email Address"), "samuel@hopecare.test");
    await user.type(box("Phone Number"), "0706 789 0123");
    await user.click(screen.getByRole("radio", { name: /Professional plan/ }));
}

beforeEach(() => {
    setTenantsStub(TENANTS_STUB);
    push.mockClear();
    success.mockClear();
});

describe("Provision New Tenant", () => {
    it("waits for every field, then adds an inactive tenant first", async () => {
        const user = renderForm(<TenantFormScreen />);
        expect(button("Provision Tenant")).toHaveAttribute(
            "aria-disabled",
            "true",
        );

        await fill(user, "Hope-Care");
        await user.click(button("Provision Tenant"));

        await waitFor(() => expect(push).toHaveBeenCalledWith("/tenants"));
        expect(readTenantsStub()).toHaveLength(TENANTS_STUB.length + 1);
        expect(readTenantsStub()[0].tenant).toMatchObject({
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
        const user = renderForm(<TenantFormScreen />);
        await fill(user, "bright-care");
        await user.click(button("Provision Tenant"));

        expect(
            await screen.findByText("Another tenant uses this subdomain"),
        ).toBeVisible();
        expect(push).not.toHaveBeenCalled();
        expect(readTenantsStub()).toHaveLength(TENANTS_STUB.length);
    });

    it("refuses a subdomain and a phone number that cannot work", async () => {
        const user = renderForm(<TenantFormScreen />);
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

describe("Edit Tenant Record", () => {
    it("starts from the record, leaves the plan out and saves a change", async () => {
        const user = renderForm(<EditTenantScreen tenantId="stub-Ten-1005" />);

        expect(box("Phone Number")).toHaveValue("801 234 5678");
        expect(screen.queryByRole("radio")).not.toBeInTheDocument();
        expect(button("Save Changes")).toHaveAttribute("aria-disabled", "true");

        await user.clear(box("Full Name"));
        await user.type(box("Full Name"), "Ada Obi");
        await user.click(button("Save Changes"));

        await waitFor(() =>
            expect(push).toHaveBeenCalledWith("/tenants/stub-Ten-1005"),
        );
        expect(readTenantsStub()[0].tenant).toMatchObject({
            contactName: "Ada Obi",
            // Its own subdomain does not count as taken.
            subdomain: "lagos-homecare",
            contactPhone: "+2348012345678",
        });
    });
});
