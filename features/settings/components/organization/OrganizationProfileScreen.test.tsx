import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { Permission } from "@/features/permissions/types";
import { notify } from "@/lib/notify";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { OrganizationProfileScreen } from "./OrganizationProfileScreen";

// covers: spec 0032 AC-1, AC-3, AC-4, AC-5, AC-6

vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn() } }));

const createObjectURL = vi.fn(() => "blob:photo");
const revokeObjectURL = vi.fn();

beforeEach(() => {
    vi.clearAllMocks();
    // jsdom has neither.
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
});

function renderScreen(permissions?: Permission[]) {
    const user = stubAdminUser("anyone@careconnect.test");
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(
        login({ ...user, permissions: permissions ?? user.permissions }),
    );
    render(
        <TestProviders store={store}>
            <OrganizationProfileScreen />
        </TestProviders>,
    );
}

const button = (name: string) => screen.queryByRole("button", { name });
const pick = (file: File) =>
    fireEvent.change(screen.getByLabelText("Organization photo file"), {
        target: { files: [file] },
    });
const image = (type = "image/png", bytes = 10) =>
    new File([new Uint8Array(bytes)], "logo.png", { type });

describe("OrganizationProfileScreen", () => {
    it("shows the details, the usage and the primary contact", () => {
        renderScreen();

        expect(
            screen.getByRole("heading", {
                level: 1,
                name: "Organization Profile",
            }),
        ).toBeInTheDocument();
        for (const text of [
            "Domiciliary Care",
            "lagos-homecare.careconnect.ng",
            "Tenant-0004",
            "Active",
            "260 slots remaining on Enterprise",
            "120 carer seats available",
            "Amina Okafor",
            "+2348012345678",
        ]) {
            expect(screen.getByText(text)).toBeInTheDocument();
        }
        expect(screen.getByText(/\+4\.2%/)).toBeInTheDocument();
    });

    it("saves a new photo and says so", async () => {
        renderScreen();
        const file = image();
        pick(file);

        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "Organization photo updated",
            ),
        );
        expect(createObjectURL).toHaveBeenCalledWith(file);
    });

    it.each([
        ["a wrong type", image("application/pdf"), /not a JPG, PNG or WebP/],
        ["a large file", image("image/png", 2_000_001), /larger than 2MB/],
    ])("refuses %s", (_, file, message) => {
        renderScreen();
        pick(file);

        expect(screen.getByRole("alert")).toHaveTextContent(message);
        expect(button("Update")).toHaveAccessibleDescription(message);
        expect(button("Update")).not.toHaveAttribute("aria-busy");
    });

    it("asks before deleting, then offers Upload with focus on it", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.click(button("Delete")!);
        expect(screen.getByRole("alertdialog")).toHaveAccessibleName(
            "Delete organization photo?",
        );
        await user.click(button("Delete photo")!);

        await waitFor(() => expect(button("Upload")).toHaveFocus());
        expect(button("Delete")).not.toBeInTheDocument();
        expect(screen.getByText("LH")).toBeInTheDocument();
    });

    it("hides the photo actions from an admin who may only read", () => {
        renderScreen(["SYSTEM_CONFIGURATION.read"]);

        expect(screen.getByText("Organization photo")).toBeInTheDocument();
        expect(button("Delete")).not.toBeInTheDocument();
        expect(button("Update")).not.toBeInTheDocument();
    });
});
