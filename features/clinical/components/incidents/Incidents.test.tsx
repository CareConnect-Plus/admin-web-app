import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    NOTE,
    clinical,
    comeBack,
    failWith,
    figure,
    incidentNow,
    loseAnswer,
    recordReads,
    recordSaves,
    valueOf,
} from "@/features/clinical/components/clinical.test-utils";
import {
    READ_ONLY,
    button,
    choose,
    findButton,
    notFoundPage,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import {
    mockActivity,
    mockDay,
    mockIncidentId,
} from "@/mocks/fixtures/clinical";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { IncidentDetailScreen } from "./IncidentDetailScreen";
import { IncidentsScreen } from "./IncidentsScreen";

// covers: spec 0011 AC-2 to AC-8

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const cards = () =>
    within(screen.getByRole("list", { name: "Incidents" })).getAllByRole(
        "link",
    );
const note = () => screen.getByLabelText(/Clinical manager review note/);

async function openList(search = "") {
    const user = await renderPatients(<IncidentsScreen />, { search });
    await screen.findByRole("list", { name: "Incidents" });
    await settled();
    return user;
}
async function openIncident(n: number, email?: string) {
    const user = await renderPatients(
        <IncidentDetailScreen id={mockIncidentId(n)} />,
        { email },
    );
    await screen.findByRole("heading", { level: 1, name: `INC-00${n}` });
    return user;
}
/** Leaves the Clinical Manager role with only these grants. */
function managerMay(grants: { write: boolean; configure: boolean }) {
    const role = getMockStore().roles.TENANT.find(
        ({ name }) => name === "Clinical Manager",
    )!;
    role.permissions = role.permissions.map(p =>
        p.module === "CLINICAL_MANAGEMENT" ? { ...p, ...grants } : p,
    );
    return "clinical@careconnect.test";
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("IncidentsScreen", () => {
    it("shows the API's figures, the 48 hour banner and six cards a page", async () => {
        const user = await openList();
        expect(figure("Total incidents")).toHaveTextContent("7");
        expect(figure("Open")).toHaveTextContent("4");
        expect(figure("Under review")).toHaveTextContent("1");
        expect(figure("Resolved")).toHaveTextContent("2");
        expect(
            screen.getByText(
                "2 incidents have been unresolved for more than 48 hours",
            ),
        ).toBeVisible();
        expect(cards()).toHaveLength(6);

        const first = screen.getByRole("link", { name: "Fall, INC-00128" });
        expect(first).toHaveAttribute(
            "href",
            `/clinical/incidents/${mockIncidentId(128)}`,
        );
        expect(first).toHaveTextContent("High severity");
        const urgent = screen.getByRole("link", { name: /INC-00127/ });
        expect(urgent).toHaveTextContent("Escalated");
        expect(urgent).toHaveTextContent("Over 48 hours");

        await user.click(button("Next"));
        await waitFor(() => expect(cards()).toHaveLength(1));
    });

    it("sends the tab, filters and search together, and keeps search out of the URL", async () => {
        const onUrlUpdate = vi.fn();
        const user = await renderPatients(<IncidentsScreen />, { onUrlUpdate });
        await screen.findByRole("list", { name: "Incidents" });
        const reads = recordReads();

        await user.click(screen.getByRole("tab", { name: "Open" }));
        await user.click(button(/Filters/));
        await choose(user, "Severity", "High");
        await user.click(button("Apply"));
        await user.type(screen.getByLabelText("Search incidents"), "amina");
        await waitFor(() =>
            expect(reads.at(-1)).toBe(
                "/incidents?status=OPEN&search=amina&page=0&size=6&severity=HIGH",
            ),
        );
        await waitFor(() => expect(cards()).toHaveLength(1));
        const url = onUrlUpdate.mock.lastCall![0].queryString;
        expect(url).toContain("open");
        expect(url).toContain("HIGH");
        expect(url).not.toContain("amina");
    });

    it("filters by the days raised, from the URL (AC-2, AC-6)", async () => {
        const reads = recordReads();
        const [from, to] = [mockDay(-6), mockDay(-2)];
        await openList(`?incidents_range=${from}_${to}`);
        expect(reads).toContain(
            `/incidents?page=0&size=6&from=${from}&to=${to}`,
        );
        expect(screen.queryByRole("link", { name: /INC-00128/ })).toBeNull();
        expect(screen.getByRole("link", { name: /INC-00127/ })).toBeVisible();
    });

    it("tells an empty log from a search with no match", async () => {
        const user = await openList();
        await user.type(screen.getByLabelText("Search incidents"), "nobody");
        await user.click(await findButton(/Clear/));
        await waitFor(() => expect(cards()).toHaveLength(6));

        clinical().incidents = [];
        comeBack();
        expect(
            await screen.findByText("No incidents logged yet"),
        ).toBeVisible();
    });

    it("keeps the cards and says so when a refresh fails", async () => {
        const user = await openList();
        failWith("get", "/incidents", 400);
        failWith("get", "/incidents/summary", 400);
        comeBack();
        expect(
            await screen.findByText("This page could not refresh"),
        ).toBeVisible();
        expect(cards()).toHaveLength(6);

        server.resetHandlers();
        await user.click(button("Try again"));
        await waitFor(() =>
            expect(
                screen.queryByText("This page could not refresh"),
            ).not.toBeInTheDocument(),
        );
    });

    it("takes every patient off the screen once access is refused", async () => {
        await openList();
        expect(screen.getAllByText(/Amina Okafor/)[0]).toBeVisible();
        failWith("get", "/incidents", 403, "PERMISSION_DENIED");
        failWith("get", "/incidents/summary", 403, "PERMISSION_DENIED");
        comeBack();
        await waitFor(() =>
            expect(screen.queryByText(/Amina Okafor/)).not.toBeInTheDocument(),
        );
        expect(screen.queryByText(/48 hours/)).not.toBeInTheDocument();
        expect(
            screen.getAllByText("You don't have access to this.").length,
        ).toBeGreaterThan(0);
    });

    it("offers Retry when the first load fails", async () => {
        failWith("get", "/incidents", 400);
        await renderPatients(<IncidentsScreen />);
        expect(
            await screen.findByText("We could not load this list"),
        ).toBeVisible();
    });
});

describe("IncidentDetailScreen", () => {
    it("shows what was reported, and that files cannot be opened", async () => {
        await openIncident(128);
        expect(valueOf("NEWS2 score")).toHaveTextContent("3");
        expect(screen.getByText(/slipped on a wet/)).toBeVisible();
        expect(screen.getByText(/Helped the patient to a chair/)).toBeVisible();
        expect(screen.getByText("incident-photo-001.jpg")).toBeVisible();
        expect(screen.getByText("482 KB")).toBeVisible();
        expect(
            screen.getByText("Attachments cannot be opened here yet."),
        ).toBeVisible();
        expect(screen.getByText("Not flagged")).toBeVisible();
        expect(screen.getByText("Incident reported")).toBeVisible();
    });

    it("shows the safeguarding reference, and links the visit (AC-7)", async () => {
        incidentNow(127).incident.visitId = "visit-1";
        await openIncident(127);
        expect(screen.getByText("Flagged")).toBeVisible();
        expect(screen.getByText("SG-00042")).toBeVisible();
        expect(screen.getByRole("link", { name: "VIS-00127" })).toHaveAttribute(
            "href",
            "/visits/visit-1",
        );
    });

    it("shows the not found page for an unknown id", async () => {
        await renderPatients(<IncidentDetailScreen id="nobody" />);
        expect(await notFoundPage()).toBeVisible();
    });

    it("marks as under review, then signs off with a long enough note", async () => {
        const user = await openIncident(128);
        const saves = recordSaves();
        await user.type(note(), "Too short");
        await user.click(button("Mark as Under Review"));
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: "Mark as Under Review" }),
            ).not.toBeInTheDocument(),
        );
        expect(note()).toHaveValue("Too short"); // Kept while typing.

        await user.click(button("Sign Off Incident"));
        expect(
            await screen.findByText("Write at least 20 characters"),
        ).toBeVisible();
        expect(saves).toHaveLength(1);
        expect(screen.getByText(/This note goes to the carer/)).toBeVisible();

        await user.clear(note());
        await user.type(note(), NOTE);
        await user.click(button("Sign Off Incident"));
        await screen.findByText("Signed off at");
        expect(saves).toHaveLength(2);
        expect(incidentNow(128).signOffNote).toBe(NOTE);
        expect(notify.success).toHaveBeenLastCalledWith(
            "Incident signed off successfully",
            expect.any(String),
        );
    });

    it("hides every control from a reader", async () => {
        await openIncident(128, READ_ONLY);
        expect(screen.queryByText("Review and sign off")).toBeNull();
    });

    it("lets Write only mark as under review", async () => {
        await openIncident(128, managerMay({ write: true, configure: false }));
        expect(button("Mark as Under Review")).toBeVisible();
        expect(
            screen.getByText("Signing off needs the Configure permission."),
        ).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Sign Off Incident" }),
        ).toBeNull();
    });

    it("lets Configure only sign off", async () => {
        await openIncident(128, managerMay({ write: false, configure: true }));
        expect(button("Sign Off Incident")).toBeVisible();
        expect(
            screen.queryByRole("button", { name: "Mark as Under Review" }),
        ).toBeNull();
    });

    const colleagueSignsOff = () => {
        const record = incidentNow(128);
        record.incident.status = "RESOLVED";
        record.signOffNote = "Their note";
        record.signedOffByName = "Helen Adeyemi";
        record.history.unshift(mockActivity("SIGNED_OFF", "Helen Adeyemi"));
    };

    it("sends nothing when a colleague already signed off", async () => {
        const user = await openIncident(128);
        const saves = recordSaves();
        colleagueSignsOff();
        await user.type(note(), NOTE);
        await user.click(button("Sign Off Incident"));
        expect(await screen.findByText("Their note")).toBeVisible();
        expect(saves).toEqual([]);
        expect(notify.warning).toHaveBeenCalledWith(
            "Already decided by Helen Adeyemi",
            expect.any(String),
        );
    });

    it("does not mark as under review what a colleague already started (AC-5)", async () => {
        const user = await openIncident(128);
        const saves = recordSaves();
        const record = incidentNow(128);
        record.incident.status = "UNDER_REVIEW";
        record.history.unshift(mockActivity("UNDER_REVIEW", "Helen Adeyemi"));
        await user.click(button("Mark as Under Review"));
        await waitFor(() =>
            expect(notify.warning).toHaveBeenCalledWith(
                "Already decided by Helen Adeyemi",
                expect.any(String),
            ),
        );
        expect(saves).toEqual([]);
        expect(
            screen.queryByRole("button", { name: "Mark as Under Review" }),
        ).toBeNull();
    });

    it("shows a colleague's sign off when the server refuses ours", async () => {
        const user = await openIncident(128);
        let reads = 0;
        server.events.on("response:mocked", ({ request }) => {
            // Right after our own check, a colleague signs off.
            if (request.method === "GET" && ++reads === 1) colleagueSignsOff();
        });
        await user.type(note(), NOTE);
        await user.click(button("Sign Off Incident"));
        expect(await screen.findByText("Their note")).toBeVisible();
        expect(notify.warning).toHaveBeenCalledTimes(1);
        expect(notify.success).not.toHaveBeenCalled();
    });

    it("sends nothing and keeps the note when the check fails", async () => {
        const user = await openIncident(128);
        const saves = recordSaves();
        failWith("get", "/incidents/:id", 500);
        await user.type(note(), NOTE);
        await user.click(button("Sign Off Incident"));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(saves).toEqual([]);
        expect(note()).toHaveValue(NOTE);
    });

    it("never repeats a sign off whose answer was lost", async () => {
        const user = await openIncident(128);
        const saves = recordSaves();
        loseAnswer("post", "/incidents/:id/sign-off");
        await user.type(note(), NOTE);
        await user.click(button("Sign Off Incident"));
        await waitFor(() =>
            expect(notify.error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                "Check the record before trying again.",
            ),
        );
        expect(saves).toHaveLength(1);
        expect(note()).toHaveValue(NOTE);
    });

    it("shows a refused note's reason beside the field", async () => {
        const user = await openIncident(128);
        failWith("post", "/incidents/:id/sign-off", 400, "X", "Note too plain");
        await user.type(note(), NOTE);
        await user.click(button("Sign Off Incident"));
        expect(await screen.findByText("Note too plain")).toBeVisible();
    });

    it("takes the record off the screen once access is refused", async () => {
        await openIncident(128);
        failWith("get", "/incidents/:id", 403, "PERMISSION_DENIED");
        comeBack();
        expect(
            await screen.findByText("You don't have access to this."),
        ).toBeVisible();
        expect(screen.queryByText(/Amina Okafor/)).not.toBeInTheDocument();
    });
});
