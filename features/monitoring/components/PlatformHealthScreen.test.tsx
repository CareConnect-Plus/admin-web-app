import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    button,
    dialog,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import type { MonitoringThresholds } from "@/features/monitoring/types";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { moduleApi } from "@/lib/test/moduleApi";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { PlatformHealthScreen } from "./PlatformHealthScreen";

// covers: spec 0024 AC-1 to AC-6, AC-8 to AC-10 and AC-12 to AC-15, on the
// `/sys/monitoring` endpoints

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const { failWith, loseAnswer, recordReads, recordSaves } = moduleApi(
    "/monitoring",
    "sys",
);
const SUPER_ADMIN = "platform@careconnect.test";
/** Platform portal, and only reads Platform Monitoring. */
const READER = "access@careconnect.test";
/** A failed read is tried again after a second. */
const AFTER_RETRY = { timeout: 4000 };
const MINUTE = 60_000;

const health = () => getMockStore().health;
const setHealth = (change: Partial<ReturnType<typeof health>>) => {
    getMockStore().health = { ...health(), ...change };
};
const setLimits = (change: Partial<MonitoringThresholds>) =>
    setHealth({ thresholds: { ...health().thresholds!, ...change } });

async function open(email = SUPER_ADMIN) {
    const user = await renderPatients(<PlatformHealthScreen />, { email });
    await settled();
    return user;
}
const panel = (name: string) => within(screen.getByRole("region", { name }));
const title = () => screen.getByRole("heading", { name: "Platform Health" });
const card = (label: string) =>
    screen.getByText(label, { selector: "dt" }).parentElement;
const disconnected = () =>
    screen.findByText("Health data unavailable", {}, AFTER_RETRY);
const noFigures = () =>
    expect(screen.queryByText("API success rate")).not.toBeInTheDocument();

/** The tab becomes visible again, which reads again. */
const comeBack = () =>
    act(async () => {
        window.dispatchEvent(new Event("visibilitychange"));
        document.dispatchEvent(new Event("visibilitychange"));
    });
/** The server answers nothing until the returned function is called. */
function holdReads() {
    let release = () => {};
    const held = new Promise<void>(resolve => (release = resolve));
    server.use(
        http.get("*/api/v1/admin/sys/monitoring", async () => {
            await held;
            return HttpResponse.json(health());
        }),
    );
    return release;
}

/** From the header's button, or the last one on the page. */
async function openForm(
    user: Awaited<ReturnType<typeof open>>,
    from: 0 | -1 = 0,
) {
    await user.click(
        screen
            .getAllByRole("button", { name: "Configure Threshold" })
            .at(from)!,
    );
    return dialog("Configure Thresholds");
}
type FormView = Awaited<ReturnType<typeof openForm>>;
const RESPONSE = "Max API Response Time (ms)";
const submit = (form: FormView) =>
    form.getByRole("button", { name: "Configure Threshold" });
async function type(
    user: Awaited<ReturnType<typeof open>>,
    form: FormView,
    label: string,
    text: string,
) {
    await user.clear(form.getByLabelText(label));
    await user.type(form.getByLabelText(label), text);
}
const closed = () =>
    waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
    server.events.removeAllListeners();
    vi.useRealTimers();
});

describe("the figures", () => {
    it("shows the API's figures and what is past its limit", async () => {
        setLimits({ minUptimePercent: 99.99 });
        await open();

        expect(card("API success rate")).toHaveTextContent(
            /99\.98%Below the 99\.99% limit$/,
        );
        expect(card("Avg response time")).toHaveTextContent(
            /346msAbove the 300ms limit$/,
        );
        expect(card("BLE device sync rate")).toHaveTextContent(/98\.4%$/);
        expect(card("Active admin sessions")).toHaveTextContent(/1,284$/);

        expect(
            panel("API response time").getByText("Critical"),
        ).toBeInTheDocument();
        expect(
            panel("Error rate").getByText("Above threshold"),
        ).toBeInTheDocument();
        const database = panel("Database connection health");
        expect(database.getByText("88%")).toBeInTheDocument();
        expect(database.getByText("Critical")).toBeInTheDocument();
        expect(database.getByText("176 / 200")).toBeInTheDocument();
        expect(
            database.getByText("Waiting:").nextElementSibling,
        ).toHaveTextContent("3");
        expect(panel("BLE device sync").getByText("Healthy")).toBeVisible();
    });

    it("counts a figure at its limit as within it", async () => {
        setHealth({
            averageResponseMs: 300,
            errorRatePercent: 1.5,
            successPercent: 99.9,
            bleSync: { devices: 100, inSync: 94, syncPercent: 94 },
            database: { ...health().database!, status: "HEALTHY" },
        });
        await open();

        expect(screen.queryByText(/limit$/)).not.toBeInTheDocument();
        expect(screen.queryByText("Critical")).not.toBeInTheDocument();
        expect(screen.getByText("Within threshold")).toBeInTheDocument();
    });

    it("shows nothing the API does not send", async () => {
        await open();

        for (const text of [/last hour/, /95%/, /replica/i, /latency/i])
            expect(screen.queryByText(text)).not.toBeInTheDocument();
        expect(screen.queryByText("Retry failed")).not.toBeInTheDocument();
    });

    it("copes with readings the server leaves out", async () => {
        const { configured, thresholds, requests, activeAdminSessions } =
            health();
        // Missing, not null: the contract allows both.
        server.use(
            http.get("*/api/v1/admin/sys/monitoring", () =>
                HttpResponse.json({
                    configured,
                    thresholds,
                    requests,
                    activeAdminSessions,
                    series: [],
                    breaches: [],
                }),
            ),
        );
        await open();

        expect(screen.getAllByText("No readings yet")).toHaveLength(2);
        expect(screen.getAllByText("Not available")).toHaveLength(14);
        expect(
            screen.queryByText(/Healthy|Critical|threshold$/),
        ).not.toBeInTheDocument();
        expect(screen.queryByText(/Measured since/)).not.toBeInTheDocument();
    });

    it("says when it was updated and measured since, in Lagos time", async () => {
        setHealth({ measuredSince: "2027-01-02T08:10:00Z" });
        await open();

        expect(
            screen.getByText(
                /^Updated \d\d:\d\d · Measured since 2 Jan 2027, 09:10$/,
            ),
        ).toBeInTheDocument();
    });
});

describe("page states", () => {
    it("shows the figures when the automatic retry works", async () => {
        const reads = recordReads();
        server.use(
            http.get(
                "*/api/v1/admin/sys/monitoring",
                () => new HttpResponse(null, { status: 503 }),
                { once: true },
            ),
        );
        await renderPatients(<PlatformHealthScreen />, { email: SUPER_ADMIN });

        expect(
            await screen.findByText("API success rate", {}, AFTER_RETRY),
        ).toBeVisible();
        expect(reads).toHaveLength(2);
        expect(
            screen.queryByText("Health data unavailable"),
        ).not.toBeInTheDocument();
    });

    it("does not retry when access is refused from the start", async () => {
        const reads = recordReads();
        failWith("get", "", 403, "PERMISSION_DENIED");
        await renderPatients(<PlatformHealthScreen />, { email: SUPER_ADMIN });

        expect(
            await screen.findByText("You don't have access to this."),
        ).toBeVisible();
        expect(reads).toHaveLength(1);
    });

    it("replaces the figures as soon as a refresh fails, then recovers", async () => {
        await open();
        const reads = recordReads();
        failWith("get", "", 503);
        await comeBack();

        await disconnected();
        noFigures();
        expect(reads).toHaveLength(2); // One automatic retry.
        expect(button("Configure Threshold")).toHaveAccessibleDescription(
            "Health data is unavailable",
        );

        server.resetHandlers();
        await comeBack();
        expect(await screen.findByText("API success rate")).toBeVisible();
    });

    it("stays disconnected during each new try after a failed first read", async () => {
        failWith("get", "", 503);
        const user = await renderPatients(<PlatformHealthScreen />, {
            email: SUPER_ADMIN,
        });
        await disconnected();

        const release = holdReads();
        await user.click(button("Retry now"));
        expect(screen.getByText("Health data unavailable")).toBeVisible();
        expect(screen.queryByText(/^Loading/)).not.toBeInTheDocument();

        release();
        expect(await screen.findByText("API success rate")).toBeVisible();
        await waitFor(() => expect(title()).toHaveFocus());
    });

    it("counts being offline as a failed read", async () => {
        vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
        window.dispatchEvent(new Event("offline"));
        loseAnswer("get", "");
        await renderPatients(<PlatformHealthScreen />, { email: SUPER_ADMIN });

        expect(await disconnected()).toBeVisible();
        vi.restoreAllMocks();
        window.dispatchEvent(new Event("online"));
    });

    it("never shows figures older than 2 minutes on coming back", async () => {
        await open();
        const release = holdReads();
        vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 60 * MINUTE });
        await comeBack();

        expect(screen.getByText("Loading platform health")).toBeInTheDocument();
        noFigures();

        release();
        expect(await screen.findByText("API success rate")).toBeVisible();
    });

    it("shows access refused, with no figures and no more tries", async () => {
        const user = await open();
        await openForm(user);
        failWith("get", "", 403, "PERMISSION_DENIED");
        await comeBack();

        expect(
            await screen.findByText("You don't have access to this."),
        ).toBeVisible();
        noFigures();
        await closed();
        const reads = recordReads();
        await comeBack();
        expect(reads).toEqual([]);
    });
});

describe("refreshing", () => {
    it("does not read while the tab is hidden", async () => {
        vi.useFakeTimers({
            shouldAdvanceTime: true,
            toFake: ["setInterval", "clearInterval", "Date"],
        });
        await open();
        const visible = vi
            .spyOn(document, "visibilityState", "get")
            .mockReturnValue("hidden");
        await comeBack();
        const reads = recordReads();
        await act(() => vi.advanceTimersByTimeAsync(3 * MINUTE));
        expect(reads).toEqual([]);

        visible.mockRestore();
        await comeBack();
        await waitFor(() => expect(reads).toHaveLength(1));
    });

    it("reads again every minute", async () => {
        vi.useFakeTimers({
            shouldAdvanceTime: true,
            toFake: ["setInterval", "clearInterval", "Date"],
        });
        await open();
        const reads = recordReads();

        await act(() => vi.advanceTimersByTimeAsync(MINUTE + 1000));
        await waitFor(() => expect(reads).toHaveLength(1));
        await act(() => vi.advanceTimersByTimeAsync(MINUTE + 1000));
        await waitFor(() => expect(reads).toHaveLength(2));
    });
});

describe("the limits form", () => {
    it("names each field, ties its error to it, and returns focus", async () => {
        const user = await open();
        const form = await openForm(user);
        const field = form.getByLabelText(RESPONSE);

        await user.clear(field);
        await user.tab();
        await waitFor(() =>
            expect(field).toHaveAccessibleDescription(
                /Enter the maximum API response time/,
            ),
        );
        expect(field).toBeInvalid();

        await user.keyboard("{Escape}");
        await closed();
        expect(button("Configure Threshold")).toHaveFocus();
    });

    it("saves nothing when the question is cancelled", async () => {
        const user = await open();
        const form = await openForm(user);
        await type(user, form, RESPONSE, "900");
        setLimits({ maxResponseMs: 250 });
        const saves = recordSaves();

        await user.click(submit(form));
        await screen.findByRole("alertdialog");
        await user.keyboard("{Escape}");
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );

        expect(saves).toEqual([]);
        expect(form.getByLabelText(RESPONSE)).toHaveValue("900");
        expect(health().thresholds?.maxResponseMs).toBe(250);
    });

    it("is not undone by a refresh that began before the save", async () => {
        const user = await open();
        const form = await openForm(user);
        await type(user, form, RESPONSE, "900");

        const before = structuredClone(health());
        let release = () => {};
        const held = new Promise<void>(resolve => (release = resolve));
        server.use(
            http.get(
                "*/api/v1/admin/sys/monitoring",
                async () => {
                    await held;
                    return HttpResponse.json(before);
                },
                { once: true },
            ),
        );
        const reads = recordReads();
        await comeBack();
        await waitFor(() => expect(reads).toHaveLength(1));

        await user.click(submit(form));
        await closed();
        release();
        await settled();
        expect(card("Avg response time")).toHaveTextContent(/346ms$/);
    });

    it("sets up monitoring, and the page is judged at once", async () => {
        setHealth({ configured: false, thresholds: null });
        const user = await open();
        expect(
            screen.getByText("Set the limits to start monitoring"),
        ).toBeVisible();

        const form = await openForm(user, -1);
        expect(submit(form)).toHaveAccessibleDescription(
            "Enter all five limits",
        );
        expect(
            form.getByLabelText("Max Failed Jobs"),
        ).toHaveAccessibleDescription(
            "Saved, but job queues are not shown on this page yet.",
        );
        await type(user, form, RESPONSE, "400ms");
        await type(user, form, "Min API Success Rate (%)", "99.9%");
        await type(user, form, "Max Failed Jobs", "10");
        await type(user, form, "Max 24h Error Rate (%)", "101");
        await user.click(submit(form));
        expect(
            await form.findByText("Enter a percentage from 0 to 100"),
        ).toBeInTheDocument();
        expect(
            form.getByText("Enter the minimum BLE sync success rate"),
        ).toBeInTheDocument();

        await type(user, form, "Max 24h Error Rate (%)", "1.2");
        await type(user, form, "Min BLE Sync Success Rate (%)", "99");
        // The new limits do not wait for the next read.
        await user.click(submit(form));
        await closed();

        expect(health().thresholds).toEqual({
            maxResponseMs: 400,
            minUptimePercent: 99.9,
            maxFailedJobs: 10,
            maxErrorRatePercent: 1.2,
            minBleSyncPercent: 99,
        });
        expect(card("Avg response time")).toHaveTextContent(/346ms$/);
        expect(card("BLE device sync rate")).toHaveTextContent(
            /Below the 99% limit$/,
        );
        expect(notify.success).toHaveBeenCalledWith("Thresholds saved");
        // The button that opened the form has gone.
        await waitFor(() => expect(title()).toHaveFocus());
    });

    it("keeps what is typed through a refresh and a disconnect", async () => {
        const user = await open();
        const form = await openForm(user);
        await type(user, form, RESPONSE, "900");

        setLimits({ maxFailedJobs: 77 });
        await comeBack();
        await settled();
        expect(form.getByLabelText(RESPONSE)).toHaveValue("900");
        expect(form.getByLabelText("Max Failed Jobs")).toHaveValue("10");

        failWith("get", "", 503);
        await comeBack();
        await disconnected();
        expect(form.getByLabelText(RESPONSE)).toHaveValue("900");

        // The fresh read fails, so nothing is saved.
        const saves = recordSaves();
        await user.click(submit(form));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(saves).toEqual([]);
        expect(form.getByLabelText(RESPONSE)).toHaveValue("900");
    });

    it("asks when a colleague changed them, then loads theirs or saves", async () => {
        const user = await open();
        const form = await openForm(user);
        await type(user, form, RESPONSE, "900");
        setLimits({ maxResponseMs: 250 });
        const saves = recordSaves();

        await user.click(submit(form));
        const ask = () =>
            screen.findByRole("alertdialog", {
                name: "Someone else changed this record",
            });
        await user.click(
            within(await ask()).getByRole("button", { name: "Reload" }),
        );
        await waitFor(() =>
            expect(form.getByLabelText(RESPONSE)).toHaveValue("250ms"),
        );
        expect(saves).toEqual([]);

        await type(user, form, RESPONSE, "900");
        setLimits({ maxResponseMs: 260 });
        await user.click(submit(form));
        await user.click(
            within(await ask()).getByRole("button", { name: "Save anyway" }),
        );
        await closed();
        expect(saves).toEqual(["PUT /thresholds"]);
        expect(health().thresholds?.maxResponseMs).toBe(900);
    });

    it("never sends again after a lost answer, and knows its own save", async () => {
        const user = await open();
        const form = await openForm(user);
        await type(user, form, RESPONSE, "900");
        loseAnswer("put", "/thresholds");
        const saves = recordSaves();

        await user.click(submit(form));
        await waitFor(() => expect(notify.error).toHaveBeenCalledOnce());
        expect(saves).toHaveLength(1);
        expect(form.getByLabelText(RESPONSE)).toHaveValue("900");

        setLimits({ maxResponseMs: 900 }); // It had arrived after all.
        await user.click(submit(form));
        await closed();
        expect(saves).toHaveLength(1);
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
        expect(notify.success).toHaveBeenCalledWith("Thresholds saved");
    });

    it("shows why the server refused the limits", async () => {
        const user = await open();
        const form = await openForm(user);
        await type(user, form, RESPONSE, "900");
        failWith("put", "/thresholds", 422, "INVALID", "Too slow a limit");

        await user.click(submit(form));
        expect(await form.findByRole("alert")).toHaveTextContent(
            "Too slow a limit",
        );
    });

    it("drops what was typed on Cancel", async () => {
        const user = await open();
        let form = await openForm(user);
        await type(user, form, RESPONSE, "900");
        await user.click(form.getByRole("button", { name: "Cancel" }));
        await closed();

        form = await openForm(user);
        expect(form.getByLabelText(RESPONSE)).toHaveValue("300ms");
    });
});

describe("access", () => {
    it("hides the limits from an admin who can only read", async () => {
        await open(READER);
        expect(screen.getByText("API success rate")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Configure Threshold" }),
        ).not.toBeInTheDocument();
    });

    it("tells a reader who can set monitoring up", async () => {
        setHealth({ configured: false, thresholds: null });
        await open(READER);
        expect(
            screen.getByText(/Ask an admin who can configure monitoring\.$/),
        ).toBeVisible();
    });

    it("opens for the platform portal only", () => {
        const { permissions } = stubAdminUser(SUPER_ADMIN);
        expect(resolveRouteAccess("/monitoring", permissions, "PLATFORM")).toBe(
            "allow",
        );
        expect(resolveRouteAccess("/monitoring", permissions, "TENANT")).toBe(
            "deny",
        );
    });
});
