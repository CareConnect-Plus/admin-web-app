import { configureStore } from "@reduxjs/toolkit";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { authApi } from "@/features/auth/api/authApi";
import authReducer, { login } from "@/features/auth/reducer/authSlice";
import { organizationKeys } from "@/features/settings/api/organizationQueries";
import type { ComingDetails } from "@/features/settings/types";
import { a11yProblems } from "@/features/training/components/training.test-utils";
import { setSession } from "@/lib/api/session";
import { createTestQueryClient, TestProviders } from "@/lib/test/TestProviders";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { MOCK_ORGANIZATION } from "@/mocks/handlers/organization";
import { server } from "@/mocks/node";
import { createMockToken } from "@/mocks/tokens";

import { OrganizationProfileScreen } from "./OrganizationProfileScreen";

// covers: spec 0032 AC-1, AC-3, AC-8 to AC-14

const ENDPOINT = "*/api/v1/admin/tenant/organization";

const signIn = async (email: string) =>
    setSession(
        await authApi.refresh({
            refreshToken: createMockToken("refresh", email),
        }),
    );

beforeEach(() => signIn("anyone@careconnect.test"));

function renderScreen() {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(login(stubAdminUser("anyone@careconnect.test")));
    const queryClient = createTestQueryClient();
    const view = render(
        <TestProviders store={store} queryClient={queryClient}>
            <OrganizationProfileScreen />
        </TestProviders>,
    );
    const refresh = () =>
        act(() =>
            queryClient.invalidateQueries({ queryKey: organizationKeys.all }),
        );
    return { ...view, queryClient, refresh };
}

const NOTICE = "Some details are not available here yet";

/** What the backend is asked to add (slice 2). */
const COMING: ComingDetails = {
    reference: "Tenant-0004",
    status: "ACTIVE",
    organizationType: "DOMICILIARY_CARE",
    subdomain: "bright-care",
    contactName: "Ada Obi",
    contactEmail: "ada@brightcare.test",
    contactPhone: "+234 800 000 0000",
    activePatients: 1200,
    activeCarers: 610,
    visitsToday: 110,
    visitsYesterday: 100,
};
const FULL = { ...MOCK_ORGANIZATION, ...COMING };

const answer = (body: object, status = 200) =>
    server.use(http.get(ENDPOINT, () => HttpResponse.json(body, { status })));

/** The value shown under a label. */
const field = (label: string) => screen.getByText(label).nextElementSibling;

const metric = (label: string) => screen.getByText(label).parentElement;

describe("OrganizationProfileScreen", () => {
    it("shows the name, the plan and its limits from the API", async () => {
        renderScreen();
        expect(screen.getByRole("status")).toHaveTextContent(
            "Loading your organization",
        );

        await screen.findByText("BC");
        expect(field("Organization name")).toHaveTextContent("Bright Care");
        expect(field("Plan")).toHaveTextContent("Enterprise");
        expect(metric("Active patients")).toHaveTextContent("of 1,500");
        expect(metric("Active carers")).toHaveTextContent("of 600");
        expect(await a11yProblems()).toEqual([]);
    });

    it("keeps the Figma's other details as dashes, never a 0", async () => {
        renderScreen();
        await screen.findByText("BC");

        for (const label of [
            "Organization type",
            "Subdomain",
            "Tenant ID",
            "Provision status",
            "Full name",
            "Email address",
            "Phone number",
        ])
            expect(field(label)).toHaveTextContent("Not available");
        for (const label of [
            "Active patients",
            "Active carers",
            "Visits today",
        ])
            expect(field(label)).toHaveTextContent("Not available");
        expect(
            screen.getAllByText("Current number not available"),
        ).toHaveLength(3);
        expect(screen.queryByText(/remaining|yesterday/)).toBeNull();
    });

    it("shows the initials, and no photo action that could not save", async () => {
        renderScreen();
        await screen.findByText("BC");

        expect(screen.getByText("Organization photo")).toBeInTheDocument();
        expect(screen.getByText("BC")).toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it.each([
        [
            "null",
            {
                ...MOCK_ORGANIZATION,
                planName: null,
                maxPatients: null,
                maxCarers: null,
            },
        ],
        ["missing", { name: "Bright Care", features: [] }],
    ])(
        "reads %s limits as no limit, and no plan as a dash",
        async (_, body) => {
            answer(body);
            renderScreen();
            await screen.findByText("BC");

            expect(screen.getByText("No patient limit")).toBeInTheDocument();
            expect(screen.getByText("No carer limit")).toBeInTheDocument();
            expect(field("Plan")).toHaveTextContent("Not available");
        },
    );

    it("shows a limit of 0 as 0, not as no limit", async () => {
        answer({ ...MOCK_ORGANIZATION, maxCarers: 0 });
        renderScreen();
        await screen.findByText("BC");

        expect(metric("Active carers")).toHaveTextContent("of 0");
    });

    it("says so when it cannot load, and tries again", async () => {
        answer({ error: "INVALID_INPUT", message: "Server words" }, 400);
        renderScreen();
        expect(
            await screen.findByText("We could not load your organization"),
        ).toBeInTheDocument();

        server.resetHandlers();
        await userEvent.click(screen.getByRole("button", { name: "Retry" }));
        expect(await screen.findByText("BC")).toBeInTheDocument();
    });

    it("shows the refusal with no retry when the API answers 403", async () => {
        answer({ error: "PERMISSION_DENIED", message: "No." }, 403);
        renderScreen();

        expect(
            await screen.findByText("You don't have access to this."),
        ).toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
});

describe("details still to come", () => {
    it("explains the dashes, and says who can change the details", async () => {
        renderScreen();

        expect(await screen.findByText(NOTICE)).toBeInTheDocument();
        expect(
            screen.getByText(
                "To change these details or the primary contact, contact CareConnect support.",
            ),
        ).toBeInTheDocument();
    });

    it("shows each one as soon as the API sends it, with no notice", async () => {
        answer(FULL);
        renderScreen();
        await screen.findByText("BC");

        expect(screen.queryByText(NOTICE)).toBeNull();
        expect(field("Organization type")).toHaveTextContent(
            "Domiciliary Care",
        );
        expect(field("Subdomain")).toHaveTextContent(
            "bright-care.careconnect.ng",
        );
        expect(field("Tenant ID")).toHaveTextContent("Tenant-0004");
        expect(field("Provision status")).toHaveTextContent("Active");
        expect(field("Full name")).toHaveTextContent("Ada Obi");
        expect(field("Email address")).toHaveTextContent("ada@brightcare.test");
        expect(field("Phone number")).toHaveTextContent("+234 800 000 0000");
        expect(metric("Active patients")).toHaveTextContent(
            "300 slots remaining on Enterprise",
        );
        expect(metric("Active carers")).toHaveTextContent(
            "0 carer seats available",
        );
        expect(metric("Visits today")).toHaveTextContent("+10.0%vs. yesterday");
        expect(await a11yProblems()).toEqual([]);
    });

    it("gives no notice for a phone, type or subdomain left empty", async () => {
        answer({
            ...FULL,
            contactPhone: null,
            organizationType: null,
            subdomain: null,
        });
        renderScreen();
        await screen.findByText("BC");

        expect(screen.queryByText(NOTICE)).toBeNull();
        for (const label of ["Phone number", "Organization type", "Subdomain"])
            expect(field(label)).toHaveTextContent("Not available");
    });

    it("reads a count of 0 as 0, with no notice", async () => {
        answer({
            ...FULL,
            activePatients: 0,
            activeCarers: 0,
            visitsToday: 0,
            visitsYesterday: 0,
        });
        renderScreen();
        await screen.findByText("BC");

        expect(screen.queryByText(NOTICE)).toBeNull();
        for (const label of [
            "Active patients",
            "Active carers",
            "Visits today",
        ])
            expect(field(label)).toHaveTextContent(/^0/);
    });

    it.each([
        "reference",
        "status",
        "activePatients",
        "activeCarers",
        "visitsToday",
        "visitsYesterday",
    ])("keeps the notice while %s is null", async key => {
        answer({ ...FULL, [key]: null });
        renderScreen();

        expect(await screen.findByText(NOTICE)).toBeInTheDocument();
    });
});

describe("a failed refresh", () => {
    const REFUSED = "You don't have access to this.";
    const refuse = () =>
        answer({ error: "PERMISSION_DENIED", message: "No." }, 403);
    const fail = () => answer({ error: "INTERNAL", message: "Oops" }, 500);

    afterEach(() => {
        focusManager.setFocused(undefined);
        onlineManager.setOnline(true);
    });

    it("keeps the details and says when they were last updated", async () => {
        const { refresh } = renderScreen();
        await screen.findByText("BC");
        fail();
        await refresh();

        expect(
            await screen.findByText(/What you see was last updated/),
        ).toBeInTheDocument();
        expect(field("Organization name")).toHaveTextContent("Bright Care");

        server.resetHandlers();
        await userEvent.click(screen.getByRole("button", { name: "Retry" }));
        await waitFor(() =>
            expect(screen.queryByText(/last updated/)).toBeNull(),
        );
    });

    it("replaces the details with the refusal when access is removed", async () => {
        answer(FULL);
        const { refresh } = renderScreen();
        await screen.findByText("Ada Obi");
        refuse();
        await refresh();

        expect(await screen.findByText(REFUSED)).toBeInTheDocument();
        expect(screen.queryByText("Ada Obi")).toBeNull();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("never brings the details back when a later read fails another way", async () => {
        answer(FULL);
        const { refresh, unmount, queryClient } = renderScreen();
        await screen.findByText("Ada Obi");
        refuse();
        await refresh();
        await screen.findByText(REFUSED);

        let reads = 0;
        server.use(
            http.get(ENDPOINT, () => {
                reads += 1;
                return HttpResponse.json(
                    { error: "INTERNAL" },
                    { status: 500 },
                );
            }),
        );
        await act(async () => {
            focusManager.setFocused(false);
            focusManager.setFocused(true);
            onlineManager.setOnline(false);
            onlineManager.setOnline(true);
            await new Promise(resolve => setTimeout(resolve, 50));
        });
        expect(reads).toBe(0);
        expect(screen.getByText(REFUSED)).toBeInTheDocument();

        // Nothing is left for the next visit to show.
        unmount();
        await waitFor(() =>
            expect(
                queryClient.getQueryData(organizationKeys.mine()),
            ).toBeUndefined(),
        );
    });
});

describe("the mock organization group", () => {
    it("answers tenant admins only", async () => {
        await signIn("platform@careconnect.test");
        renderScreen();

        expect(
            await screen.findByText("You don't have access to this."),
        ).toBeInTheDocument();
    });
});
