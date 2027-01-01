import * as React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import authReducer, { login, logout } from "@/features/auth/reducer/authSlice";
import { visitsApi } from "@/features/visits/api/visitsApi";
import { LiveVisitMapScreen } from "@/features/visits/components/map/LiveVisitMapScreen";
import liveMapReducer from "@/features/visits/reducer/liveMapSlice";
import type { LiveMap, MapPin } from "@/features/visits/types";
import { LIVE_MAP_TITLE } from "@/features/visits/visitLabels";
import { startActivityTracking } from "@/lib/activity";
import { setSession } from "@/lib/api/session";
import { apiUrl } from "@/lib/api/url";
import { TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { apiError } from "@/mocks/respond";
import { createMockToken } from "@/mocks/tokens";
import { createQueryClient } from "@/providers/QueryProvider";

// covers: spec 0017 AC-14 (notices), AC-15 (hidden refresh and tab title),
// AC-16 (out of date banner), and AC-7 with a notice from a hidden area. It
// uses the app's own query client, so the app's retry rule is in play.

const MAP_URL = apiUrl("/api/v1/admin/tenant/visits/live-map");
const EMAIL = "anyone@careconnect.test";

let map: LiveMap;
let failure: (() => Response) | null;
let requests: number;
let visibility: DocumentVisibilityState;

beforeEach(async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    visibility = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(
        () => visibility,
    );
    document.title = LIVE_MAP_TITLE;
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await signIn();
    map = await visitsApi.liveMap();
    failure = null;
    requests = 0;
    server.use(
        http.get(MAP_URL, () => {
            requests += 1;
            return failure?.() ?? HttpResponse.json(map);
        }),
    );
});
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

async function signIn(idleTimeoutMinutes?: number) {
    const tokens = await authApi.refresh({
        refreshToken: createMockToken("refresh", EMAIL),
    });
    setSession({
        ...tokens,
        idleTimeoutMinutes: idleTimeoutMinutes ?? tokens.idleTimeoutMinutes,
    });
}

const pass = (seconds: number) =>
    act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
/** Long waits in steps, so each answer arrives before the next refresh. */
async function passMinutes(minutes: number) {
    for (let step = 0; step < minutes * 4; step += 1) await pass(15);
}
const changeCarer = (name: string, changes: Partial<MapPin>) => {
    map = {
        ...map,
        visits: map.visits.map(visit =>
            visit.carer?.name === name ? { ...visit, ...changes } : visit,
        ),
    };
};
const fail = (name: string) =>
    changeCarer(name, { livenessStatus: "NEEDS_ATTENTION" });
const recover = (name: string) =>
    changeCarer(name, { livenessStatus: "VERIFIED" });
const show = (next: DocumentVisibilityState) =>
    act(() => {
        visibility = next;
        document.dispatchEvent(
            new Event("visibilitychange", { bubbles: true }),
        );
    });

async function open(search = "", email = EMAIL) {
    const store = configureStore({
        reducer: { auth: authReducer, liveMap: liveMapReducer },
    });
    store.dispatch(login(stubAdminUser(email)));
    const queryClient = createQueryClient();
    const ui = (page: React.ReactNode) => (
        <NuqsTestingAdapter hasMemory searchParams={search}>
            <TestProviders store={store} queryClient={queryClient}>
                {page}
            </TestProviders>
        </NuqsTestingAdapter>
    );
    const { rerender } = render(ui(<LiveVisitMapScreen />));
    await screen.findByText(/visits? · Updated/);
    return {
        store,
        user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }),
        leave: () => rerender(ui(<p>Another page</p>)),
        comeBack: async () => {
            rerender(ui(<LiveVisitMapScreen />));
            await pass(1);
        },
    };
}

const strip = () => screen.queryByRole("region", { name: "Liveness notices" });
const notices = () =>
    strip()
        ? within(strip()!)
              .getAllByRole("listitem")
              .map(item => item.querySelector("[id^=notice-]")!.textContent)
        : [];
const noticeFor = (name: string) =>
    `Liveness concern: ${name} needs attention.`;
const banner = () => screen.queryByText("The map is out of date");

describe("liveness notices", () => {
    it("stays quiet about concerns already there, then announces a new one", async () => {
        await open();
        expect(notices()).toEqual([]);

        fail("Daniel Obi");
        await pass(31);
        expect(notices()).toEqual([noticeFor("Daniel Obi")]);
        expect(screen.getByRole("log")).toHaveTextContent(
            noticeFor("Daniel Obi"),
        );
        expect(document.title).toBe("(1) Live visit map");
    });

    it("opens a visit the area filter hides, under All areas", async () => {
        const { user } = await open("?map_area=Oregun");
        expect(screen.queryByText("Daniel Obi")).not.toBeInTheDocument();
        fail("Daniel Obi");
        await pass(31);

        await user.click(screen.getByRole("button", { name: "Open" }));
        expect(
            screen.getByRole("combobox", { name: "Area" }),
        ).toHaveTextContent("All areas");
        const details = screen.getByRole("region", { name: "Visit details" });
        expect(within(details).getByText("Daniel Obi")).toBeInTheDocument();
        expect(
            screen.getByRole("heading", { name: "Visit details" }),
        ).toHaveFocus();
        expect(notices()).toEqual([]);
        expect(document.title).toBe(LIVE_MAP_TITLE);
    });

    it("closes when the carer recovers, and comes back if it happens again", async () => {
        const { user } = await open();
        fail("Daniel Obi");
        await pass(31);
        await user.click(screen.getByRole("button", { name: "Dismiss" }));
        await pass(31);
        expect(notices()).toEqual([]);

        recover("Daniel Obi");
        await pass(31);
        fail("Daniel Obi");
        await pass(31);
        expect(notices()).toEqual([noticeFor("Daniel Obi")]);

        recover("Daniel Obi");
        await pass(31);
        expect(notices()).toEqual([]);
    });

    it("shows the newest three, then the rest on request", async () => {
        const { user } = await open();
        recover("Sarah Eze");
        fail("Daniel Obi");
        await pass(31);
        for (const [name, time] of [
            ["Sarah Eze", "2026-12-08T09:33:00Z"],
            ["Sola Akinwale", "2026-12-08T09:35:00Z"],
            ["Mary Adekunle", "2026-12-08T09:34:00Z"],
        ]) {
            fail(name);
            changeCarer(name, { livenessAt: time });
        }
        // Sarah was verified in between, so she counts as new again.
        await pass(31);

        const newest = ["Sola Akinwale", "Mary Adekunle", "Sarah Eze"];
        expect(notices()).toEqual(newest.map(noticeFor));
        await user.click(screen.getByRole("button", { name: "and 1 more" }));
        expect(notices()).toEqual([...newest, "Daniel Obi"].map(noticeFor));
        expect(strip()).toHaveFocus();
    });

    it("remembers while the admin is on another page, until sign out", async () => {
        const { user, store, leave, comeBack } = await open();
        fail("Daniel Obi");
        await pass(31);
        await user.click(screen.getByRole("button", { name: "Dismiss" }));

        leave();
        fail("Mary Adekunle");
        await comeBack();
        expect(notices()).toEqual([noticeFor("Mary Adekunle")]);
        expect(document.title).toBe("(1) Live visit map");

        leave();
        expect(document.title).toBe(LIVE_MAP_TITLE);
        act(() => void store.dispatch(logout()));
        await comeBack();
        expect(notices()).toEqual([]);
    });

    it("drops a selected visit that leaves, and does not open it again", async () => {
        const { user } = await open();
        const all = map;
        await user.click(screen.getByRole("button", { name: /Daniel Obi/ }));
        map = {
            ...all,
            visits: all.visits.filter(v => v.carer?.name !== "Daniel Obi"),
        };
        await pass(31);
        expect(screen.getByText("Select a visit pin")).toBeInTheDocument();

        map = all;
        await pass(31);
        expect(
            screen.getByRole("button", { name: /Daniel Obi/ }),
        ).toBeInTheDocument();
        expect(screen.getByText("Select a visit pin")).toBeInTheDocument();
    });
});

describe("liveness notices, edge cases", () => {
    it("closes when the visit checks out, or leaves the map", async () => {
        await open();
        fail("Daniel Obi");
        fail("Mary Adekunle");
        await pass(31);
        expect(notices()).toHaveLength(2);

        changeCarer("Daniel Obi", { visitStatus: "COMPLETED" });
        map = {
            ...map,
            visits: map.visits.filter(v => v.carer?.name !== "Mary Adekunle"),
        };
        await pass(31);
        expect(notices()).toEqual([]);
        expect(document.title).toBe(LIVE_MAP_TITLE);
    });

    it("stays open while refreshing fails", async () => {
        await open();
        fail("Daniel Obi");
        await pass(31);
        failure = () => apiError(500, "INTERNAL", "It broke.");
        await pass(31);
        expect(notices()).toEqual([noticeFor("Daniel Obi")]);
    });

    it("keeps the area filter when it already shows the visit", async () => {
        const { user } = await open("?map_area=Opebi");
        fail("Daniel Obi");
        await pass(31);
        await user.click(screen.getByRole("button", { name: "Open" }));
        expect(
            screen.getByRole("combobox", { name: "Area" }),
        ).toHaveTextContent("Opebi");
        expect(
            within(
                screen.getByRole("region", { name: "Visit details" }),
            ).getByText("Daniel Obi"),
        ).toBeInTheDocument();
    });

    // AC-10 together with AC-14
    it("shows a read only admin the notice, never the phone number", async () => {
        const { user } = await open("", "readonly@careconnect.test");
        fail("Daniel Obi");
        await pass(31);
        await user.click(screen.getByRole("button", { name: "Open" }));
        expect(
            screen.getByText("Liveness check needs attention"),
        ).toBeInTheDocument();
        expect(screen.queryByText("Contact Carer")).not.toBeInTheDocument();
        expect(document.body).not.toHaveTextContent("+234");
    });
});

describe("the area filter (AC-7)", () => {
    const chooseArea = async (
        user: Awaited<ReturnType<typeof open>>["user"],
        name: string,
    ) => {
        await user.click(screen.getByRole("combobox", { name: "Area" }));
        await user.click(await screen.findByRole("option", { name }));
    };

    it("does not bring back a selection it once hid", async () => {
        const { user } = await open();
        await user.click(screen.getByRole("button", { name: /Sarah Eze/ }));
        await chooseArea(user, "Opebi");
        await chooseArea(user, "All areas");
        expect(
            screen.getByRole("button", { name: /Sarah Eze/ }),
        ).toBeInTheDocument();
        expect(screen.getByText("Select a visit pin")).toBeInTheDocument();
    });

    it("shows a visit with no area only under All areas", async () => {
        changeCarer("Daniel Obi", { area: null });
        const { user } = await open();
        expect(
            screen.getByRole("button", { name: /Daniel Obi/ }),
        ).toBeInTheDocument();
        await chooseArea(user, "Opebi");
        expect(screen.queryByText("Daniel Obi")).not.toBeInTheDocument();
    });

    it("copes with an area from the URL that has no visits", async () => {
        await open("?map_area=Surulere");
        expect(
            screen.getByRole("combobox", { name: "Area" }),
        ).toHaveTextContent("Surulere");
        expect(screen.getByText("No visits to show")).toBeInTheDocument();
    });
});

describe("refreshing while hidden", () => {
    it("shows both the count and Paused in the tab title", async () => {
        await signIn(5);
        await open();
        show("hidden");
        fail("Daniel Obi");
        await passMinutes(6);
        expect(document.title).toBe("(1) Paused · Live visit map");
    });

    it("counts from the last key press, not from when it was hidden", async () => {
        await signIn(5);
        await open();
        await passMinutes(6);
        show("hidden");
        await pass(2);
        expect(document.title).toBe("Paused · Live visit map");
    });

    it("gives refreshing 2 fresh minutes after a pause", async () => {
        await signIn(5);
        await open();
        failure = () => apiError(500, "INTERNAL", "It broke.");
        show("hidden");
        await passMinutes(8);
        show("visible");
        await pass(5);
        expect(banner()).not.toBeInTheDocument();
        await passMinutes(2.25);
        expect(banner()).toBeInTheDocument();
    });

    it("goes on after a failed request, which a retry would hold up", async () => {
        await open();
        show("hidden");
        failure = () => apiError(500, "INTERNAL", "It broke.");
        await pass(31);
        const afterFailure = requests;
        failure = null;
        fail("Daniel Obi");
        await pass(31);

        expect(requests).toBe(afterFailure + 1);
        expect(document.title).toBe("(1) Live visit map");
    });

    it("pauses after 30 idle minutes, and refreshes at once on return", async () => {
        await open();
        show("hidden");
        await passMinutes(29);
        expect(document.title).toBe(LIVE_MAP_TITLE);

        await passMinutes(2);
        expect(document.title).toBe("Paused · Live visit map");
        const paused = requests;
        await act(async () => {
            window.dispatchEvent(new Event("online"));
        });
        await passMinutes(5);
        expect(requests).toBe(paused);

        show("visible");
        await pass(1);
        expect(requests).toBe(paused + 1);
        expect(document.title).toBe(LIVE_MAP_TITLE);
    });

    it("pauses sooner when the session's own idle limit is shorter", async () => {
        await signIn(5);
        await open();
        show("hidden");
        await passMinutes(6);
        expect(document.title).toBe("Paused · Live visit map");
    });

    it("keeps going, or starts again, on a key press in another tab", async () => {
        const stop = startActivityTracking();
        const otherTab = new BroadcastChannel("cc.activity");
        const pressElsewhere = async () => {
            otherTab.postMessage(Date.now());
            // The message travels in real time, not on the fake clock.
            await act(() => new Promise(resolve => setImmediate(resolve)));
            await pass(2);
        };
        await open();
        show("hidden");
        await passMinutes(20);
        await pressElsewhere();
        await passMinutes(20);
        expect(document.title).toBe(LIVE_MAP_TITLE);

        await passMinutes(11);
        expect(document.title).toBe("Paused · Live visit map");
        const paused = requests;
        await pressElsewhere();
        expect(document.title).toBe(LIVE_MAP_TITLE);
        expect(requests).toBe(paused + 1);

        otherTab.close();
        stop();
    });

    it("never pauses a map on screen", async () => {
        await open();
        await passMinutes(40);
        expect(document.title).toBe(LIVE_MAP_TITLE);
    });
});

describe("when refreshing fails", () => {
    it.each([
        ["the server fails", () => apiError(500, "INTERNAL", "It broke.")],
        ["the browser is offline", () => HttpResponse.error()],
    ])("warns after 2 minutes when %s, with the age", async (_name, answer) => {
        const { user } = await open();
        failure = answer;
        await passMinutes(1);
        expect(banner()).not.toBeInTheDocument();
        expect(screen.getByRole("alert")).toHaveTextContent(
            /could not refresh/,
        );

        await passMinutes(1.25);
        expect(banner()).toBeInTheDocument();
        expect(screen.getByText("2 minutes")).toBeInTheDocument();
        expect(screen.queryByText(/could not refresh/)).toBeNull();
        expect(
            screen.getByRole("button", { name: /Sarah Eze/ }),
        ).toBeInTheDocument();
        await passMinutes(1);
        expect(screen.getByText("3 minutes")).toBeInTheDocument();

        failure = null;
        await user.click(screen.getByRole("button", { name: "Try again" }));
        await pass(1);
        expect(banner()).not.toBeInTheDocument();
    });

    it("keeps the banner when Try again fails too", async () => {
        const { user } = await open();
        failure = () => apiError(500, "INTERNAL", "It broke.");
        await passMinutes(2.5);
        const before = requests;
        await user.click(screen.getByRole("button", { name: "Try again" }));
        await pass(1);
        expect(requests).toBe(before + 1);
        expect(banner()).toBeInTheDocument();
    });

    it("takes the age from this browser's clock, not the API's", async () => {
        map = { ...map, updatedAt: "2020-01-01T00:00:00Z" };
        await open();
        failure = () => apiError(500, "INTERNAL", "It broke.");
        await passMinutes(2.25);
        expect(screen.getByText("2 minutes")).toBeInTheDocument();
    });

    it("waits 2 minutes from opening, even when the visits are older", async () => {
        const { leave, comeBack } = await open();
        leave();
        await passMinutes(4);
        failure = () => apiError(500, "INTERNAL", "It broke.");
        await comeBack();
        expect(screen.getByText(/could not refresh/)).toBeInTheDocument();
        expect(banner()).not.toBeInTheDocument();

        await passMinutes(2.25);
        expect(banner()).toBeInTheDocument();
        expect(screen.getByText("6 minutes")).toBeInTheDocument();
    });

    it("gives the age in hours once it is over an hour", async () => {
        await open();
        failure = () => apiError(500, "INTERNAL", "It broke.");
        await passMinutes(65.25);
        expect(screen.getByText("1h 05m")).toBeInTheDocument();
    });

    it("clears names, notices and the title when access is refused, and stops", async () => {
        await open();
        fail("Daniel Obi");
        await pass(31);
        expect(document.title).toBe("(1) Live visit map");

        failure = () => apiError(403, "PERMISSION_DENIED", "Not allowed.");
        await pass(31);
        expect(
            screen.getByText("You don't have access to this."),
        ).toBeInTheDocument();
        expect(screen.queryByText(/Daniel Obi|Sarah Eze/)).toBeNull();
        expect(strip()).toBeNull();
        expect(document.title).toBe(LIVE_MAP_TITLE);

        const refused = requests;
        show("hidden");
        show("visible");
        await passMinutes(2);
        expect(requests).toBe(refused);
    });
});
