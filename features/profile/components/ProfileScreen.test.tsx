import { configureStore } from "@reduxjs/toolkit";
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    onTestFinished,
    vi,
} from "vitest";

import authReducer, { login } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import { authApi } from "@/features/auth/api/authApi";
import { profileApi } from "@/features/profile/api/profileApi";
import type { MyProfile } from "@/features/profile/types";
import { a11yProblems } from "@/features/training/components/training.test-utils";
import { notify } from "@/lib/notify";
import { setSession } from "@/lib/api/session";
import { TestProviders } from "@/lib/test/TestProviders";
import {
    LOCKOUT_CODE,
    EXPIRED_CODE,
    WRONG_CODE,
    WRONG_PASSWORD,
} from "@/mocks/fixtures/auth";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";

import { ProfileScreen } from "./ProfileScreen";

// covers: spec 0033 AC-1, AC-3 to AC-14

vi.mock("@/lib/notify", () => ({
    notify: { success: vi.fn(), error: vi.fn() },
}));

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
    vi.unstubAllGlobals();
});

const EMAIL = "platform@careconnect.test";
const NAME = "Stub Platform Owner";
const PROFILE = "*/api/v1/admin/sys/profile";

const TENANT: AdminUser = {
    ...stubAdminUser("anyone@careconnect.test"),
    fullName: "Helen Adeyemi",
    email: "helenadeyemi@brightcare.com",
};

beforeEach(async () => {
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", EMAIL),
        }),
    );
});

function renderScreen(user = stubAdminUser(EMAIL)) {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(user));
    render(
        <TestProviders store={store}>
            <ProfileScreen />
        </TestProviders>,
    );
    return store;
}

/** Makes one call answer with this failure from now on. */
const failWith = (
    method: "get" | "post",
    path: string,
    status: number,
    error: string,
    details?: object,
) =>
    server.use(
        http[method](PROFILE + path, () =>
            HttpResponse.json(
                { error, message: "Server words", details },
                { status },
            ),
        ),
    );
const SAVED_PHOTO = "https://api.test/avatars/new.png";
/** jsdom's file cannot reach the mock's form parser, so answer for it. */
const acceptPhoto = () =>
    server.use(
        http.post(`${PROFILE}/photo`, () =>
            HttpResponse.json({
                mfaEnabled: true,
                mfaCanBeTurnedOff: true,
                avatarUrl: SAVED_PHOTO,
            }),
        ),
    );
/** What the next reads of the profile answer. */
const serverHas = (changes: object) =>
    server.use(
        http.get(PROFILE, () =>
            HttpResponse.json({
                fullName: NAME,
                avatarUrl: null,
                mfaEnabled: true,
                mfaCanBeTurnedOff: true,
                ...changes,
            }),
        ),
    );
const loseAnswer = (path: string) =>
    server.use(http.post(PROFILE + path, () => HttpResponse.error()));

/** Counts the calls to one profile endpoint from now on. */
const countCalls = (method: "GET" | "POST", path: string) => {
    let calls = 0;
    const count = ({ request }: { request: Request }) => {
        const { pathname } = new URL(request.url);
        if (request.method === method && pathname.endsWith(`/profile${path}`))
            calls++;
    };
    server.events.on("request:start", count);
    onTestFinished(() => server.events.removeListener("request:start", count));
    return () => calls;
};

const section = (name: string) => within(screen.getByRole("region", { name }));
const save = (name: string) =>
    section(name).getByRole("button", { name: "Save Changes" });
const pick = (type = "image/png", content = "x") =>
    fireEvent.change(screen.getByLabelText(/Upload a photo/), {
        target: { files: [new File([content], "me.png", { type })] },
    });
const photo = () => screen.queryByRole("img", { name: NAME });
const findToggle = () =>
    screen.findByRole("switch", { name: "Email authentication" });
const toggle = () =>
    screen.getByRole("switch", { name: "Email authentication" });

describe("ProfileScreen personal info", () => {
    it("shows the signed in admin's details, which cannot be edited", () => {
        renderScreen();
        for (const [label, value] of [
            ["First name", "Stub"],
            ["Last name", "Platform Owner"],
            ["Email address", EMAIL],
            ["Role", "Platform Owner"],
        ]) {
            expect(screen.getByLabelText(label)).toHaveValue(value);
            expect(screen.getByLabelText(label)).toBeDisabled();
        }
        expect(save("Personal Info")).toHaveAccessibleDescription(
            "No changes yet",
        );
    });

    it("previews a photo, then saves it for the header too", async () => {
        const user = userEvent.setup();
        acceptPhoto();
        const store = renderScreen();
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
        expect(photo()).toHaveAttribute("src", SAVED_PHOTO);
        expect(store.getState().auth.user?.avatarUrl).toBe(SAVED_PHOTO);
    });

    it("keeps the chosen photo and says why it was refused", async () => {
        const user = userEvent.setup();
        failWith("post", "/photo", 400, "INVALID_IMAGE");
        renderScreen();
        pick();
        await waitFor(() => expect(photo()).toBeInTheDocument());
        await user.click(save("Personal Info"));
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Server words",
        );
        expect(photo()).toBeInTheDocument();
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("shows a photo whose answer was lost in the header too", async () => {
        const user = userEvent.setup();
        const store = renderScreen();
        await findToggle();
        loseAnswer("/photo");
        serverHas({ avatarUrl: SAVED_PHOTO });
        pick();
        await waitFor(() => expect(photo()).toBeInTheDocument());
        await user.click(save("Personal Info"));
        expect(await screen.findByRole("alert")).toHaveTextContent(
            /could not confirm/,
        );
        await waitFor(() =>
            expect(store.getState().auth.user?.avatarUrl).toBe(SAVED_PHOTO),
        );
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("refuses a file over 2MB before sending it", async () => {
        renderScreen();
        pick("image/png", "x".repeat(2 * 1024 * 1024 + 1));
        expect(await screen.findByRole("alert")).toHaveTextContent(/2MB/);
        expect(photo()).not.toBeInTheDocument();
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
        acceptPhoto();
        renderScreen();
        pick("image/png", "first");
        await waitFor(() => expect(photo()).toBeInTheDocument());
        await user.click(save("Personal Info"));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());

        pick("image/png", "second");
        await waitFor(() =>
            expect(photo()!.getAttribute("src")).not.toBe(SAVED_PHOTO),
        );
        await user.click(
            section("Personal Info").getByRole("button", { name: "Cancel" }),
        );
        expect(photo()).toHaveAttribute("src", SAVED_PHOTO);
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

describe("ProfileScreen photo limits and sending", () => {
    it.each([
        ["an image at the largest size", "image/png", "x"],
        ["a JPG", "image/jpeg", "x"],
        ["a file of exactly 2MB", "image/png", "x".repeat(2 * 1024 * 1024)],
    ])("accepts %s (AC-3)", async (_, type, content) => {
        imageSize = { width: 800, height: 400 };
        renderScreen();
        pick(type, content);
        await waitFor(() => expect(photo()).toBeInTheDocument());
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("sends nothing for a refused file (AC-3)", async () => {
        const sent = countCalls("POST", "/photo");
        const user = userEvent.setup();
        renderScreen();
        pick("image/webp");
        await screen.findByRole("alert");
        await user.click(save("Personal Info"));
        expect(sent()).toBe(0);
    });

    it("links the reason to the file input (AC-3)", async () => {
        renderScreen();
        pick("image/webp");
        await screen.findByRole("alert");
        const input = screen.getByLabelText(/Upload a photo/);
        expect(input).toHaveAccessibleDescription(/not a PNG/);
        expect(input).toBeInvalid();
    });

    it("keeps the preview when the server says the file is too large (AC-3)", async () => {
        failWith("post", "/photo", 413, "FILE_TOO_LARGE");
        const user = userEvent.setup();
        renderScreen();
        pick();
        await waitFor(() => expect(photo()).toBeInTheDocument());
        await user.click(save("Personal Info"));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith("Server words"),
        );
        expect(photo()).toBeInTheDocument();
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("sends a lost photo once, and leaves the header alone if the read fails (AC-9)", async () => {
        const user = userEvent.setup();
        serverHas({ avatarUrl: "https://api.test/avatars/old.png" });
        const store = renderScreen();
        await findToggle();
        loseAnswer("/photo");
        failWith("get", "", 500, "OOPS");
        const sent = countCalls("POST", "/photo");
        const reads = countCalls("GET", "");
        pick();
        await screen.findByText("me.png chosen. Save changes to keep it.");
        await user.click(save("Personal Info"));
        await screen.findByText(/could not confirm/);
        await waitFor(() => expect(reads()).toBe(1));
        expect(sent()).toBe(1);
        expect(store.getState().auth.user?.avatarUrl).toBe(
            "https://api.test/avatars/old.png",
        );
    });
});

describe("ProfileScreen header photo (AC-3, AC-9)", () => {
    it.each([
        ["a newer photo", SAVED_PHOTO, SAVED_PHOTO],
        ["no photo", null, null],
        ["the photo left out", undefined, null],
    ])(
        "matches the page when the profile comes back with %s",
        async (_, avatarUrl, expected) => {
            serverHas({ avatarUrl });
            const store = renderScreen({
                ...stubAdminUser(EMAIL),
                avatarUrl: "https://api.test/avatars/old.png",
            });
            await findToggle();
            await waitFor(() =>
                expect(store.getState().auth.user?.avatarUrl).toBe(expected),
            );
        },
    );

    it("still gets the photo when the page is left during the upload", async () => {
        let answer = () => {};
        const held = new Promise<MyProfile>(
            resolve =>
                (answer = () =>
                    resolve({ avatarUrl: SAVED_PHOTO } as MyProfile)),
        );
        // jsdom drops a file upload whose answer is held back.
        const upload = vi.spyOn(profileApi, "uploadPhoto");
        upload.mockReturnValue(held);
        onTestFinished(() => upload.mockRestore());
        const user = userEvent.setup();
        const store = renderScreen();
        await findToggle();
        pick();
        await screen.findByText("me.png chosen. Save changes to keep it.");
        await user.click(save("Personal Info"));
        cleanup();
        answer();
        await waitFor(() =>
            expect(store.getState().auth.user?.avatarUrl).toBe(SAVED_PHOTO),
        );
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
            expect(notify.success).toHaveBeenCalledWith(
                "Password updated",
                "Your other devices have been signed out.",
            ),
        );
        expect(screen.getByLabelText("New password")).toHaveValue("");
    });

    it("says the current password is wrong beside it, keeping what was typed", async () => {
        renderScreen();
        await fill(WRONG_PASSWORD, "New-Pass-1234", "New-Pass-1234");
        await waitFor(() =>
            expect(
                screen.getByLabelText("Current password"),
            ).toHaveAccessibleDescription(
                "Your current password is incorrect.",
            ),
        );
        expect(screen.getByLabelText("New password")).toHaveValue(
            "New-Pass-1234",
        );
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("puts a refused new password's reason beside it", async () => {
        failWith("post", "/password", 400, "PASSWORD_REUSED");
        renderScreen();
        await fill("Old-Pass-1234", "New-Pass-1234", "New-Pass-1234");
        await waitFor(() =>
            expect(
                screen.getByLabelText("New password"),
            ).toHaveAccessibleDescription("Server words"),
        );
    });

    it.each([
        ["no upper case letter", "new-pass-1234"],
        ["no lower case letter", "NEW-PASS-1234"],
        ["no number", "New-Pass-Word"],
        ["no special character", "NewPass12345"],
        ["11 characters", "New-Pass-12"],
    ])("refuses a password with %s (AC-4)", async (_, next) => {
        const sent = countCalls("POST", "/password");
        renderScreen();
        await fill("Old-Pass-1234", next, next);
        expect(await screen.findByText(/at least 12/)).toBeInTheDocument();
        expect(screen.getByLabelText("New password")).toBeInvalid();
        expect(sent()).toBe(0);
    });

    it("takes 72 characters, and refuses 73 (AC-4)", async () => {
        const longest = "New-Pass-1".padEnd(72, "x");
        const typeAll = async (next: string) => {
            const user = userEvent.setup();
            for (const [label, value] of [
                ["Current password", "Old-Pass-1234"],
                ["New password", next],
                ["Confirm new password", next],
            ]) {
                await user.clear(screen.getByLabelText(label));
                await user.click(screen.getByLabelText(label));
                await user.paste(value);
            }
            await user.click(save("Password"));
        };
        renderScreen();
        await typeAll(`${longest}x`);
        expect(
            await screen.findByText("Password must be 72 characters or fewer"),
        ).toBeInTheDocument();
        expect(notify.success).not.toHaveBeenCalled();

        await typeAll(longest);
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
    });

    it("sends the passwords as typed, spaces included (AC-4)", async () => {
        let body: unknown;
        server.use(
            http.post(`${PROFILE}/password`, async ({ request }) => {
                body = await request.json();
                return new HttpResponse(null, { status: 204 });
            }),
        );
        renderScreen();
        await fill(" Old-Pass-1234", "New-Pass-1234 ", "New-Pass-1234 ");
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(body).toEqual({
            currentPassword: " Old-Pass-1234",
            newPassword: "New-Pass-1234 ",
            confirmPassword: "New-Pass-1234 ",
        });
    });

    it("puts a refused confirmation beside it (AC-4)", async () => {
        failWith("post", "/password", 400, "PASSWORDS_DO_NOT_MATCH");
        renderScreen();
        await fill("Old-Pass-1234", "New-Pass-1234", "New-Pass-1234");
        await waitFor(() =>
            expect(
                screen.getByLabelText("Confirm new password"),
            ).toHaveAccessibleDescription("Server words"),
        );
        expect(screen.getByLabelText("New password")).toBeValid();
    });

    it("reads the logins again, as the other devices were signed out (AC-4, AC-7)", async () => {
        renderScreen();
        await section("Where you’re logged in").findAllByRole("listitem");
        const reads = countCalls("GET", "/logins");
        await fill("Old-Pass-1234", "New-Pass-1234", "New-Pass-1234");
        await waitFor(() => expect(reads()).toBe(1));
    });

    it("sends a lost password change only once, keeping what was typed (AC-9)", async () => {
        loseAnswer("/password");
        const sent = countCalls("POST", "/password");
        renderScreen();
        await fill("Old-Pass-1234", "New-Pass-1234", "New-Pass-1234");
        await waitFor(() => expect(notify.error).toHaveBeenCalled());
        expect(sent()).toBe(1);
        expect(screen.getByLabelText("New password")).toHaveValue(
            "New-Pass-1234",
        );
    });

    it("keeps the passwords out of Redux, browser storage and the address (security)", async () => {
        const store = renderScreen();
        await fill("Old-Pass-1234", "New-Pass-1234", "New-Pass-1234");
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        const kept = JSON.stringify([
            store.getState(),
            { ...window.localStorage },
            { ...window.sessionStorage },
            window.location.href,
        ]);
        expect(kept).not.toMatch(/(Old|New)-Pass-1234/);
    });

    it("does not ask before leaving with something typed (AC-14)", async () => {
        const user = userEvent.setup();
        renderScreen();
        await user.type(screen.getByLabelText("New password"), "abc");
        const leaving = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(leaving);
        expect(leaving.defaultPrevented).toBe(false);
    });

    it("shows the lock after too many wrong passwords", async () => {
        failWith("post", "/password", 429, "TOO_MANY_ATTEMPTS");
        renderScreen();
        await fill("Old-Pass-1234", "New-Pass-1234", "New-Pass-1234");
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith("Server words"),
        );
    });

    it("does not claim either way when no answer comes back", async () => {
        loseAnswer("/password");
        renderScreen();
        await fill("Old-Pass-1234", "New-Pass-1234", "New-Pass-1234");
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "We could not confirm your password was changed",
                expect.any(String),
            ),
        );
        expect(notify.success).not.toHaveBeenCalled();
    });
});

describe("ProfileScreen email authentication", () => {
    const openDialog = async () => {
        const user = userEvent.setup();
        await user.click(await findToggle());
        const dialog = await screen.findByRole("dialog", {
            name: "Enter Verification Code",
        });
        const code = within(dialog).getByRole("textbox", { name: "OTP code" });
        await waitFor(() => expect(code).toHaveFocus());
        return { user, dialog: within(dialog) };
    };

    it("turns off only after a code, and back on the same way", async () => {
        renderScreen();
        for (const [state, message] of [
            ["false", "Email authentication turned off"],
            ["true", "Email authentication turned on"],
        ]) {
            const { user, dialog } = await openDialog();
            expect(dialog.getByText("p***@careconnect.test")).toBeVisible();
            // Only turning it off weakens the sign in.
            const text = screen.getByRole("dialog");
            if (state === "false")
                expect(text).toHaveAccessibleDescription(/password alone/);
            else expect(text).not.toHaveAccessibleDescription(/password alone/);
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

    it("stays as it was when cancelled", async () => {
        renderScreen();
        const { user, dialog } = await openDialog();
        await user.click(dialog.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(toggle()).toHaveAttribute("aria-checked", "true");
    });

    it("closes on Escape, but not while a code is being checked", async () => {
        renderScreen();
        const first = await openDialog();
        await first.user.keyboard("{Escape}");
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );

        const { user, dialog } = await openDialog();
        let answer = () => {};
        const held = new Promise<void>(resolve => (answer = resolve));
        server.use(
            http.post(`${PROFILE}/mfa/verify`, async () => {
                await held; // No return: the mock's own answer follows.
            }),
        );
        await user.keyboard("123456");
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        await user.keyboard("{Escape}");
        expect(screen.getByRole("dialog")).toHaveAttribute("aria-busy", "true");
        answer();
        await waitFor(() =>
            expect(toggle()).toHaveAttribute("aria-checked", "false"),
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
        await user.keyboard(WRONG_CODE);
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        expect(
            await dialog.findByText(/not correct. You have 4 attempts left/),
        ).toBeInTheDocument();
        const first = dialog.getByRole("textbox", { name: "OTP code" });
        expect(first).toHaveValue("");
        await waitFor(() => expect(first).toHaveFocus());
        // The open dialog hides the page behind it, so close it to look.
        await user.click(dialog.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(toggle()).toHaveAttribute("aria-checked", "true");
    });

    it("counts down before a new code can be sent", async () => {
        renderScreen();
        const { dialog } = await openDialog();
        expect(dialog.getByText(/^0[01]:\d\d$/)).toBeInTheDocument();
        expect(
            dialog.queryByRole("button", { name: "Resend" }),
        ).not.toBeInTheDocument();
    });

    it("sends a new code once the countdown is over, then counts again", async () => {
        const { challenge } = await authApi.login({
            email: EMAIL,
            password: "Valid-Pass-123!",
        });
        server.use(
            http.post(`${PROFILE}/mfa`, () =>
                HttpResponse.json({
                    ...challenge,
                    resendAvailableInSeconds: 0,
                }),
            ),
        );
        renderScreen();
        const { user, dialog } = await openDialog();
        await user.click(dialog.getByRole("button", { name: "Resend" }));
        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "We sent you a new code",
            ),
        );
        expect(dialog.getByText("01:00")).toBeInTheDocument();
    });

    /** Opens the dialog with a real challenge, changed as the test needs. */
    const openWith = async (changes: object) => {
        const { challenge } = await authApi.login({
            email: EMAIL,
            password: "Valid-Pass-123!",
        });
        server.use(
            http.post(`${PROFILE}/mfa`, () =>
                HttpResponse.json({ ...challenge, ...changes }),
            ),
        );
        renderScreen();
        return openDialog();
    };
    const resendFails = (status: number, error: string, details?: object) =>
        server.use(
            http.post("*/auth/mfa/resend", () =>
                HttpResponse.json(
                    { error, message: "Server words", details },
                    { status },
                ),
            ),
        );

    it("checks the code against the newest one sent (AC-6)", async () => {
        const { user, dialog } = await openWith({
            challengeId: "first",
            resendAvailableInSeconds: 0,
        });
        let checked: unknown;
        server.use(
            http.post("*/auth/mfa/resend", () =>
                HttpResponse.json({
                    challengeId: "second",
                    maskedEmail: "p***@careconnect.test",
                    resendAvailableInSeconds: 60,
                    resendsRemaining: 1,
                }),
            ),
            http.post(`${PROFILE}/mfa/verify`, async ({ request }) => {
                checked = await request.json();
                return HttpResponse.json({
                    mfaEnabled: false,
                    mfaCanBeTurnedOff: true,
                });
            }),
        );
        await user.keyboard("12");
        await user.click(dialog.getByRole("button", { name: "Resend" }));
        await dialog.findByText("01:00");
        const code = dialog.getByRole("textbox", { name: "OTP code" });
        expect(code).toHaveValue("");
        await waitFor(() => expect(code).toHaveFocus());
        await user.keyboard("654321");
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        await waitFor(() => expect(notify.success).toHaveBeenCalledTimes(2));
        expect(checked).toEqual({ challengeId: "second", code: "654321" });
    });

    it("offers no new code once the server allows no more (AC-6)", async () => {
        const { dialog } = await openWith({ resendsRemaining: 0 });
        expect(dialog.queryByText(/get code/)).not.toBeInTheDocument();
        expect(
            dialog.queryByRole("button", { name: "Resend" }),
        ).not.toBeInTheDocument();
    });

    it("waits as long as the server says when asked too soon (AC-6)", async () => {
        const { user, dialog } = await openWith({
            resendAvailableInSeconds: 0,
        });
        resendFails(429, "RESEND_TOO_SOON", { retryAfterSeconds: 90 });
        await user.click(dialog.getByRole("button", { name: "Resend" }));
        expect(await dialog.findByText("01:30")).toBeInTheDocument();
    });

    it.each([
        [429, "RESEND_LIMIT"],
        [400, "CHALLENGE_INVALID"],
    ])(
        "closes and says the setting is unchanged when a resend answers %i %s (AC-5, AC-6)",
        async (status, error) => {
            const { user, dialog } = await openWith({
                resendAvailableInSeconds: 0,
            });
            resendFails(status, error);
            await user.click(dialog.getByRole("button", { name: "Resend" }));
            await waitFor(() =>
                expect(notify.error).toHaveBeenCalledWith(
                    "Email authentication was not changed",
                    expect.any(String),
                ),
            );
            await waitFor(() =>
                expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
            );
            expect(toggle()).toHaveAttribute("aria-checked", "true");
        },
    );

    it("closes for an expired code when no new one can be sent (AC-5)", async () => {
        const { user, dialog } = await openWith({ resendsRemaining: 0 });
        failWith("post", "/mfa/verify", 400, "CODE_EXPIRED");
        await user.keyboard("123456");
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(notify.error).toHaveBeenCalledWith(
            "Email authentication was not changed",
            expect.any(String),
        );
    });

    it("says a code is wrong even when the tries left are missing (AC-5)", async () => {
        renderScreen();
        const { user, dialog } = await openDialog();
        failWith("post", "/mfa/verify", 400, "INVALID_CODE");
        await user.keyboard("123456");
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        expect(
            await dialog.findByText(/That code is not correct. Check/),
        ).toBeInTheDocument();
    });

    it.each([
        ["still on", () => serverHas({ mfaEnabled: true })],
        ["unreadable", () => failWith("get", "", 500, "OOPS")],
    ])(
        "keeps the dialog and claims nothing when the answer is lost and the setting is %s (AC-9)",
        async (_, prepare) => {
            renderScreen();
            const { user, dialog } = await openDialog();
            loseAnswer("/mfa/verify");
            prepare();
            await user.keyboard("123456");
            await user.click(dialog.getByRole("button", { name: "Verify" }));
            await waitFor(() =>
                expect(
                    dialog.getByRole("textbox", { name: "OTP code" }),
                ).toBeInvalid(),
            );
            expect(screen.getByRole("dialog")).toBeInTheDocument();
            expect(notify.success).not.toHaveBeenCalled();
            expect(notify.error).not.toHaveBeenCalled();
        },
    );

    it("moves to the server's setting when it was already changed elsewhere (AC-5)", async () => {
        const user = userEvent.setup();
        renderScreen();
        const control = await findToggle();
        failWith("post", "/mfa", 409, "NO_CHANGE");
        serverHas({ mfaEnabled: false });
        await user.click(control);
        await waitFor(() =>
            expect(toggle()).toHaveAttribute("aria-checked", "false"),
        );
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("asks for one code however often the switch is pressed (AC-5)", async () => {
        const user = userEvent.setup();
        renderScreen();
        const control = await findToggle();
        let answer = () => {};
        const held = new Promise<void>(resolve => (answer = resolve));
        server.use(
            http.post(`${PROFILE}/mfa`, async () => {
                await held; // No return: the mock's own answer follows.
            }),
        );
        const sent = countCalls("POST", "/mfa");
        await user.click(control);
        await user.click(control);
        expect(control).toHaveAttribute("aria-checked", "true");
        answer();
        await screen.findByRole("dialog");
        expect(sent()).toBe(1);
    });

    it("can be turned on when the server would not let it go off again (AC-8)", async () => {
        serverHas({ mfaEnabled: false, mfaCanBeTurnedOff: false });
        renderScreen();
        expect(await findToggle()).not.toHaveAttribute("aria-disabled", "true");
    });

    it("keeps the dialog for an expired code, as a new one can be sent", async () => {
        renderScreen();
        const { user, dialog } = await openDialog();
        await user.keyboard(EXPIRED_CODE);
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        expect(await dialog.findByText(/has expired/)).toBeInTheDocument();
    });

    it("closes after too many wrong codes, leaving the setting", async () => {
        renderScreen();
        const { user, dialog } = await openDialog();
        await user.keyboard(LOCKOUT_CODE);
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "Email authentication was not changed",
                expect.any(String),
            ),
        );
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(toggle()).toHaveAttribute("aria-checked", "true");
    });

    it("reads the setting when the verify answer is lost", async () => {
        renderScreen();
        const { user, dialog } = await openDialog();
        loseAnswer("/mfa/verify");
        serverHas({ mfaEnabled: false });
        await user.keyboard("123456");
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        await waitFor(() =>
            expect(notify.success).toHaveBeenCalledWith(
                "Email authentication turned off",
            ),
        );
        await waitFor(() =>
            expect(toggle()).toHaveAttribute("aria-checked", "false"),
        );
    });

    it.each([
        [
            "says it changed when an earlier try had worked",
            () => serverHas({ mfaEnabled: false }),
            () =>
                expect(notify.success).toHaveBeenCalledWith(
                    "Email authentication turned off",
                ),
        ],
        [
            "claims nothing when the setting cannot be read",
            () => failWith("get", "", 500, "OOPS"),
            () =>
                expect(notify.error).toHaveBeenCalledWith(
                    "We could not confirm if email authentication was changed",
                    expect.any(String),
                ),
        ],
    ])("once the code is used up, %s", async (_, prepare, check) => {
        renderScreen();
        const { user, dialog } = await openDialog();
        failWith("post", "/mfa/verify", 400, "CHALLENGE_INVALID");
        prepare();
        await user.keyboard("123456");
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        await waitFor(check);
        expect(notify.error).not.toHaveBeenCalledWith(
            "Email authentication was not changed",
            expect.any(String),
        );
    });

    it("waits for the setting after a code ends, before another can be asked for (AC-5, AC-9)", async () => {
        renderScreen();
        const { user, dialog } = await openDialog();
        let answer = () => {};
        const held = new Promise<void>(resolve => (answer = resolve));
        server.use(
            http.get(PROFILE, async () => {
                await held; // No return: the mock's own answer follows.
            }),
        );
        const sent = countCalls("POST", "/mfa");
        await user.keyboard(LOCKOUT_CODE);
        await user.click(dialog.getByRole("button", { name: "Verify" }));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        expect(toggle()).toHaveAttribute("aria-busy", "true");
        await user.click(toggle());
        expect(sent()).toBe(0);
        expect(notify.error).not.toHaveBeenCalled();

        answer();
        await waitFor(() => expect(notify.error).toHaveBeenCalledTimes(1));
        expect(toggle()).not.toHaveAttribute("aria-busy");
        await user.click(toggle());
        expect(await screen.findByRole("dialog")).toBeInTheDocument();
    });

    it("opens no dialog when the code request is refused", async () => {
        failWith("post", "/mfa", 409, "MFA_COMPULSORY");
        const user = userEvent.setup();
        renderScreen();
        await user.click(await findToggle());
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith("Server words"),
        );
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("blocks the switch, with the reason, when it is compulsory", async () => {
        server.use(
            http.get(PROFILE, () =>
                HttpResponse.json({
                    mfaEnabled: true,
                    mfaCanBeTurnedOff: false,
                }),
            ),
        );
        const user = userEvent.setup();
        renderScreen();
        const control = await findToggle();
        expect(control).toHaveAttribute("aria-disabled", "true");
        expect(control).toHaveAccessibleDescription(/is required/);
        await user.click(control);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        // A profile with no name or email falls back to the sign in details.
        expect(screen.getByLabelText("Email address")).toHaveValue(EMAIL);
    });
});

describe("ProfileScreen", () => {
    it("lists the logins, marking this device and the ones still open", async () => {
        renderScreen();
        const items = await section("Where you’re logged in").findAllByRole(
            "listitem",
        );
        expect(items).toHaveLength(3);
        expect(items[0]).toHaveTextContent("This device");
        expect(items[0]).toHaveTextContent("Active now");
        expect(items[0]).toHaveTextContent("102.89.34.17");
        expect(items[1]).toHaveTextContent("Active now");
        expect(items[1]).not.toHaveTextContent("This device");
        expect(items[2]).toHaveTextContent("Unknown device");
        expect(items[2]).toHaveTextContent("IP address not recorded");
        expect(items[2]).not.toHaveTextContent("Active now");
    });

    it("names a missing sign in time, and promises no alerts", async () => {
        server.use(
            http.get(`${PROFILE}/logins`, () =>
                HttpResponse.json([{ active: false, current: false }]),
            ),
        );
        renderScreen();
        const logins = section("Where you’re logged in");
        expect(await logins.findByRole("listitem")).toHaveTextContent(
            "Sign in time not recorded",
        );
        expect(screen.queryByText(/alert you/)).not.toBeInTheDocument();
    });

    it("keeps the server's order, in Lagos time, with no actions (AC-7)", async () => {
        server.use(
            http.get(`${PROFILE}/logins`, () =>
                HttpResponse.json(
                    ["Tablet", "   ", "Laptop"].map(device => ({
                        device,
                        ipAddress: " ",
                        signedInAt: "2026-11-30T23:30:00Z",
                        active: false,
                        current: false,
                    })),
                ),
            ),
        );
        renderScreen();
        const logins = section("Where you’re logged in");
        const items = await logins.findAllByRole("listitem");
        expect(items.map(item => item.textContent)).toEqual(
            ["Tablet", "Unknown device", "Laptop"].map(
                device =>
                    `${device}IP address not recorded • 1 Dec 2026, 00:30`,
            ),
        );
        expect(logins.queryByRole("button")).not.toBeInTheDocument();
    });

    it("says when there are no logins to show (AC-7)", async () => {
        server.use(http.get(`${PROFILE}/logins`, () => HttpResponse.json([])));
        renderScreen();
        expect(
            await screen.findByText("No logins to show yet."),
        ).toBeInTheDocument();
    });

    it("keeps the details and password when the profile cannot be read (AC-1)", async () => {
        failWith("get", "", 500, "OOPS");
        renderScreen();
        expect(
            await section("Two-Factor Authentication").findByText(
                "We could not load your security settings",
            ),
        ).toBeInTheDocument();
        expect(screen.queryByRole("switch")).not.toBeInTheDocument();
        expect(screen.getByLabelText("Email address")).toHaveValue(EMAIL);
        expect(screen.getByLabelText("New password")).toBeEnabled();
    });

    it("says what saving a password does before anything is typed", () => {
        renderScreen();
        expect(
            section("Password").getByText(/signs you out on your other/),
        ).toBeInTheDocument();
    });

    it("offers Retry for the part that failed and keeps the rest", async () => {
        failWith("get", "/logins", 500, "OOPS");
        const user = userEvent.setup();
        renderScreen();
        const logins = section("Where you’re logged in");
        const retry = await logins.findByRole("button", { name: "Retry" });
        expect(await findToggle()).toBeInTheDocument();
        server.resetHandlers();
        await user.click(retry);
        expect(await logins.findAllByRole("listitem")).toHaveLength(3);
    });

    // The backend has no profile endpoints for tenants.
    it("shows a tenant admin their details only, and calls nothing", async () => {
        const calls: string[] = [];
        const record = ({ request }: { request: Request }) =>
            void calls.push(request.url);
        server.events.on("request:start", record);
        renderScreen({ ...TENANT, avatarUrl: "https://x.test/helen.png" });
        for (const [label, value] of [
            ["First name", "Helen"],
            ["Last name", "Adeyemi"],
            ["Email address", "helenadeyemi@brightcare.com"],
            ["Role", "Tenant Admin"],
        ]) {
            expect(screen.getByLabelText(label)).toHaveValue(value);
        }
        expect(
            await screen.findByRole("img", { name: "Helen Adeyemi" }),
        ).toHaveAttribute("src", "https://x.test/helen.png");
        expect(screen.getByText(/cannot be changed here yet/)).toBeVisible();
        expect(screen.getAllByRole("region")).toHaveLength(1);
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        expect(screen.queryByRole("switch")).not.toBeInTheDocument();
        expect(await a11yProblems()).toEqual([]);
        expect(calls).toEqual([]);
        server.events.removeListener("request:start", record);
    });

    it("has no accessibility problems, with the dialog open too", async () => {
        const user = userEvent.setup();
        renderScreen();
        await findToggle();
        await section("Where you’re logged in").findAllByRole("listitem");
        expect(await a11yProblems()).toEqual([]);
        await user.click(toggle());
        await screen.findByRole("dialog");
        expect(await a11yProblems()).toEqual([]);
    });
});
