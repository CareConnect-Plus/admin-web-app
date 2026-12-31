import { configureStore } from "@reduxjs/toolkit";
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import { a11yProblems } from "@/features/training/components/training.test-utils";
import { notify } from "@/lib/notify";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";

import { ProfileScreen } from "./ProfileScreen";

// covers: spec 0033 AC-1, AC-3 to AC-7

vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn() } }));

/** What the next image decodes to; null is a file that is not an image. */
let imageSize: { width: number; height: number } | null;

beforeEach(() => {
    vi.clearAllMocks();
    imageSize = { width: 400, height: 400 };
    // jsdom never loads an image.
    vi.stubGlobal(
        "Image",
        class {
            complete = true;
            naturalWidth = imageSize?.width ?? 0;
            naturalHeight = imageSize?.height ?? 0;
            decode = () =>
                imageSize ? Promise.resolve() : Promise.reject(new Error());
        },
    );
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

const HELEN: AdminUser = {
    ...stubAdminUser("anyone@careconnect.test"),
    fullName: "Helen Adeyemi",
    email: "helenadeyemi@brightcare.com",
};

function renderScreen(user = HELEN) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(user));
    render(
        <TestProviders store={store}>
            <ProfileScreen />
        </TestProviders>,
    );
}

const section = (name: string) => within(screen.getByRole("region", { name }));
const save = (name: string) =>
    section(name).getByRole("button", { name: "Save Changes" });
const pick = (type = "image/png", content = "x") =>
    fireEvent.change(screen.getByLabelText(/Upload a photo/), {
        target: { files: [new File([content], "me.png", { type })] },
    });
const photo = () => screen.queryByRole("img", { name: "Helen Adeyemi" });
const toggle = () =>
    screen.getByRole("switch", { name: "Email authentication" });

describe("ProfileScreen personal info", () => {
    it("shows the signed in admin's details, which cannot be edited", () => {
        renderScreen();
        for (const [label, value] of [
            ["First name", "Helen"],
            ["Last name", "Adeyemi"],
            ["Email address", "helenadeyemi@brightcare.com"],
            ["Role", "Tenant Admin"],
        ]) {
            expect(screen.getByLabelText(label)).toHaveValue(value);
            expect(screen.getByLabelText(label)).toBeDisabled();
        }
        expect(save("Personal Info")).toHaveAccessibleDescription(
            "No changes yet",
        );
    });

    it("previews a photo, then saves it", async () => {
        const user = userEvent.setup();
        renderScreen();
        pick();
        await waitFor(() => expect(photo()).toBeInTheDocument());
        expect(notify.success).not.toHaveBeenCalled();

        await user.click(save("Personal Info"));
        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "Profile photo updated",
            ),
        );
        expect(photo()).toBeInTheDocument();
        expect(save("Personal Info")).toHaveAttribute("aria-disabled", "true");
    });

    // The same page serves both portals.
    it("shows a super admin their own details", () => {
        renderScreen({
            ...stubAdminUser("platform@careconnect.test"),
            fullName: "John Akinola",
            email: "johnakinola@careconnect.com",
        });
        for (const [label, value] of [
            ["First name", "John"],
            ["Last name", "Akinola"],
            ["Email address", "johnakinola@careconnect.com"],
            ["Role", "Platform Owner"],
        ]) {
            expect(screen.getByLabelText(label)).toHaveValue(value);
        }
        expect(
            section("Where you’re logged in").getByText(
                "johnakinola@careconnect.com",
            ),
        ).toBeInTheDocument();
    });

    it("takes a photo dropped on the area", async () => {
        renderScreen();
        fireEvent.drop(screen.getByLabelText(/Upload a photo/), {
            dataTransfer: {
                files: [new File(["x"], "me.png", { type: "image/png" })],
            },
        });
        await waitFor(() => expect(photo()).toBeInTheDocument());
    });

    it("goes back to the saved photo when a later choice is cancelled", async () => {
        const user = userEvent.setup();
        renderScreen();
        pick("image/png", "first");
        await waitFor(() => expect(photo()).toBeInTheDocument());
        const saved = photo()!.getAttribute("src");
        await user.click(save("Personal Info"));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());

        pick("image/png", "second");
        await waitFor(() =>
            expect(photo()!.getAttribute("src")).not.toBe(saved),
        );
        await user.click(
            section("Personal Info").getByRole("button", { name: "Cancel" }),
        );
        expect(photo()).toHaveAttribute("src", saved);
    });

    it("keeps the latest choice when an earlier file is slower to read", async () => {
        const finish: (() => void)[] = [];
        vi.stubGlobal(
            "Image",
            class {
                complete = true;
                naturalWidth = 64;
                naturalHeight = 64;
                decode = () =>
                    new Promise<void>(resolve => finish.push(resolve));
            },
        );
        renderScreen();
        pick("image/png", "slow");
        await waitFor(() => expect(finish).toHaveLength(1));
        pick("image/png", "fast");
        await waitFor(() => expect(finish).toHaveLength(2));

        await act(async () => finish[1]());
        await waitFor(() => expect(photo()).toBeInTheDocument());
        const latest = photo()!.getAttribute("src");
        expect(latest).toContain(btoa("fast"));
        await act(async () => finish[0]());
        expect(photo()).toHaveAttribute("src", latest);
    });

    it("drops the preview on Cancel", async () => {
        const user = userEvent.setup();
        renderScreen();
        pick();
        await waitFor(() => expect(photo()).toBeInTheDocument());
        await user.click(
            section("Personal Info").getByRole("button", { name: "Cancel" }),
        );
        expect(photo()).not.toBeInTheDocument();
        expect(screen.getByText("No photo yet")).toBeInTheDocument();
    });

    it.each([
        ["a wrong type", "image/webp", { width: 1, height: 1 }, /not a PNG/],
        ["a wide image", "image/png", { width: 801, height: 400 }, /801x400px/],
        ["a tall image", "image/png", { width: 800, height: 401 }, /800x401px/],
        ["an unreadable file", "image/png", null, /could not be read/],
    ])("refuses %s", async (_, type, size, message) => {
        imageSize = size;
        renderScreen();
        pick(type);
        expect(await screen.findByRole("alert")).toHaveTextContent(message);
        expect(photo()).not.toBeInTheDocument();
        expect(save("Personal Info")).toHaveAttribute("aria-disabled", "true");
    });
});

describe("ProfileScreen password", () => {
    const fill = async (current: string, next: string, confirm: string) => {
        const user = userEvent.setup();
        await user.type(screen.getByLabelText("Current password"), current);
        await user.type(screen.getByLabelText("New password"), next);
        await user.type(screen.getByLabelText("Confirm new password"), confirm);
        await user.click(save("Password"));
    };

    it.each([
        ["a weak password", "Old-Pass-1234", "short", "short", /at least 12/],
        [
            "the same password",
            "Old-Pass-1234",
            "Old-Pass-1234",
            "Old-Pass-1234",
            /different from your current/,
        ],
        [
            "a mismatch",
            "Old-Pass-1234",
            "New-Pass-1234",
            "New-Pass-1235",
            /do not match/,
        ],
    ])("refuses %s", async (_, current, next, confirm, message) => {
        renderScreen();
        await fill(current, next, confirm);
        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("shows no error on leaving a field while the form is empty", async () => {
        const user = userEvent.setup();
        renderScreen();
        const current = section("Password").getByLabelText("Current password");

        await user.click(current);
        await user.click(document.body);
        expect(current).not.toHaveAttribute("aria-invalid");

        await user.type(current, "a");
        await user.click(section("Password").getByLabelText("New password"));
        await user.click(document.body);
        expect(
            await section("Password").findByText("Enter a new password"),
        ).toBeInTheDocument();
    });

    it("asks for the current password", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.type(screen.getByLabelText("New password"), "New-Pass-1234");
        await user.click(save("Password"));
        expect(
            await screen.findByText("Enter your current password"),
        ).toBeInTheDocument();
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("clears the values and errors on Cancel", async () => {
        const user = userEvent.setup();
        renderScreen();
        await fill("Old-Pass-1234", "short", "short");
        await screen.findByText(/at least 12/);
        await user.click(
            section("Password").getByRole("button", { name: "Cancel" }),
        );
        for (const label of [
            "Current password",
            "New password",
            "Confirm new password",
        ]) {
            expect(screen.getByLabelText(label)).toHaveValue("");
            expect(screen.getByLabelText(label)).not.toHaveAttribute(
                "aria-invalid",
            );
        }
        expect(save("Password")).toHaveAttribute("aria-disabled", "true");
    });

    it("saves, then clears the fields", async () => {
        renderScreen();
        await fill("Old-Pass-1234", "New-Pass-1234", "New-Pass-1234");
        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith("Password updated"),
        );
        expect(screen.getByLabelText("New password")).toHaveValue("");
    });
});

describe("ProfileScreen email authentication", () => {
    const openDialog = async () => {
        const user = userEvent.setup();
        await user.click(toggle());
        const dialog = await screen.findByRole("dialog", {
            name: "Enter Verification Code",
        });
        const code = within(dialog).getByRole("textbox", { name: "OTP code" });
        await waitFor(() => expect(code).toHaveFocus());
        return { user, dialog: within(dialog) };
    };

    it("turns on only after a code, and back off the same way", async () => {
        renderScreen();
        for (const [state, message] of [
            ["true", "Email authentication turned on"],
            ["false", "Email authentication turned off"],
        ]) {
            const { user, dialog } = await openDialog();
            expect(dialog.getByText("h***i@brightcare.com")).toBeVisible();
            const verify = dialog.getByRole("button", { name: "Verify" });
            expect(verify).toHaveAttribute("aria-disabled", "true");
            await user.keyboard("123456");
            await user.click(dialog.getByRole("button", { name: "Verify" }));
            await waitFor(() =>
                expect(notify.success).toHaveBeenCalledWith(message),
            );
            await waitFor(() =>
                expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
            );
            expect(toggle()).toHaveAttribute("aria-checked", state);
            await waitFor(() => expect(toggle()).toHaveFocus());
        }
    });

    it("stays off when cancelled", async () => {
        renderScreen();
        const { user, dialog } = await openDialog();
        await user.click(dialog.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(toggle()).toHaveAttribute("aria-checked", "false");
    });

    it("closes on Escape, but not while a code is being checked", async () => {
        renderScreen();
        const first = await openDialog();
        await first.user.keyboard("{Escape}");
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );

        const { user, dialog } = await openDialog();
        await user.keyboard("123456");
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        await user.keyboard("{Escape}");
        expect(screen.getByRole("dialog")).toHaveAttribute("aria-busy", "true");
        await waitFor(() =>
            expect(toggle()).toHaveAttribute("aria-checked", "true"),
        );
    });

    it("starts empty each time it opens", async () => {
        renderScreen();
        const { user, dialog } = await openDialog();
        await user.keyboard("123");
        await user.click(dialog.getByRole("button", { name: "Close" }));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        const again = await openDialog();
        expect(
            again.dialog.getByRole("textbox", { name: "OTP code" }),
        ).toHaveValue("");
    });

    it("says a code is wrong and clears it", async () => {
        renderScreen();
        const { user, dialog } = await openDialog();
        await user.keyboard("000000");
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        expect(
            await dialog.findByText(/code is not correct/),
        ).toBeInTheDocument();
        const first = dialog.getByRole("textbox", { name: "OTP code" });
        expect(first).toHaveValue("");
        await waitFor(() => expect(first).toHaveFocus());
        // The open dialog hides the page behind it, so close it to look.
        await user.click(dialog.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(toggle()).toHaveAttribute("aria-checked", "false");
    });

    it("offers a new code once the countdown ends", async () => {
        vi.useFakeTimers();
        renderScreen();
        fireEvent.click(toggle());
        await act(() => vi.advanceTimersByTimeAsync(1000));
        expect(screen.getByText("00:59")).toBeInTheDocument();
        await act(() => vi.advanceTimersByTimeAsync(59_000));
        fireEvent.click(screen.getByRole("button", { name: "Resend" }));
        await act(() => vi.advanceTimersByTimeAsync(800));
        expect(notify.success).toHaveBeenCalledWith("We sent you a new code");
        expect(screen.getByText("01:00")).toBeInTheDocument();
    });
});

describe("ProfileScreen", () => {
    it("lists the sign ins and marks this session", () => {
        renderScreen();
        const items = section("Where you’re logged in").getAllByRole(
            "listitem",
        );
        expect(items).toHaveLength(2);
        expect(items[0]).toHaveTextContent("Active now");
        expect(items[0]).toHaveTextContent("30 Dec 2026, 10:40");
        expect(items[1]).not.toHaveTextContent("Active now");
    });

    it("has no accessibility problems, with the dialog open too", async () => {
        const user = userEvent.setup();
        renderScreen();
        expect(await a11yProblems()).toEqual([]);
        await user.click(toggle());
        await screen.findByRole("dialog");
        expect(await a11yProblems()).toEqual([]);
    });
});
