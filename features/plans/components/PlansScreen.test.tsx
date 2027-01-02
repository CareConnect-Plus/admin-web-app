import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Permission } from "@/features/permissions/types";
import { resolveRouteAccess } from "@/features/permissions/routes";
import { PLANS_STUB } from "@/features/plans/stubs/plans";
import type { Plan, PlanCounts } from "@/features/plans/types";
import { buildVisibleNav } from "@/features/shell/nav";
import { renderTenants } from "@/features/tenants/components/tenants.test-utils";
import { notify } from "@/lib/notify";
import { stubAdminUser } from "@/mocks/fixtures/stubMe";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

import { PlansScreen } from "./PlansScreen";

// covers: spec 0022, Figma 4604:117517 (filled), 4604:117707 (empty) and the
// create and edit sheets 4604:117765, 4604:117814 and 4604:117863

const SUPER_ADMIN = stubAdminUser("platform@careconnect.test");
const PLANS_URL = "*/api/v1/admin/sys/plans";

/** Renders the page with `plans` in the mock API, and waits for the reads. */
async function renderScreen({
    plans,
    url = "",
    permissions,
}: { plans?: Plan[]; url?: string; permissions?: Permission[] } = {}) {
    if (plans) getMockStore().plans = plans;
    const user = await renderTenants(<PlansScreen />, {
        search: url,
        permissions,
    });
    await settled();
    return user;
}
const settled = () =>
    waitFor(() =>
        expect(document.querySelector('[aria-busy="true"]')).toBeNull(),
    );

/** The figures as the API sends them. */
const answerFigures = (figures: Partial<PlanCounts>) =>
    server.use(
        http.get(`${PLANS_URL}/summary`, () =>
            HttpResponse.json({ total: 0, active: 0, ...figures }),
        ),
    );
const fail = (status: number, message: string) => () =>
    HttpResponse.json({ error: "OOPS", message }, { status });
const comeBack = () => window.dispatchEvent(new Event("visibilitychange"));

/** Every change sent to the API, such as "PUT /stub-plan-starter". */
let sent: string[] = [];
beforeEach(() => {
    sent = [];
    server.events.on("request:start", ({ request }) => {
        const { pathname } = new URL(request.url);
        if (request.method !== "GET" && pathname.includes("/sys/plans"))
            sent.push(`${request.method} ${pathname.split("/sys/plans")[1]}`);
    });
});
afterEach(() => {
    server.events.removeAllListeners();
    vi.restoreAllMocks();
});

const STARTER = PLANS_STUB[2];
const planOf = (id: string, changes: Partial<Plan> = {}): Plan => ({
    ...STARTER,
    id,
    name: id,
    ...changes,
});

const cards = () => screen.queryAllByRole("article");
const cardNames = () => cards().map(card => card.getAttribute("aria-label"));
const card = (name: string) => screen.getByRole("article", { name });
const figure = (label: string) =>
    screen.getByText(label, { selector: "dt" }).nextElementSibling;
const button = (name: string | RegExp) => screen.getByRole("button", { name });

describe("PlansScreen", () => {
    it("shows the figures and the four Figma cards", async () => {
        await renderScreen();

        expect(figure("Total plans")).toHaveTextContent(/^4$/);
        expect(figure("Active plans")).toHaveTextContent(/^3$/);
        expect(figure("Monthly recurring revenue")).toHaveTextContent(
            /^₦2,350,000$/,
        );
        expect(cardNames()).toEqual([
            "Enterprise plan",
            "Professional plan",
            "Starter plan",
            "Legacy Domiciliary plan",
        ]);

        const enterprise = card("Enterprise plan");
        for (const text of [
            "₦450,000",
            "₦4,860,000 billed annually",
            "Max active patients: 2,000",
            "Max active carers: 800",
            "Visit duration cap: 8 hrs / visit",
            "Assigned tenants: 2",
        ]) {
            expect(enterprise).toHaveTextContent(text);
        }
        expect(
            within(enterprise)
                .getAllByRole("listitem")
                .slice(4)
                .map(tag => tag.textContent),
        ).toEqual(["eMAR", "LMS", "Analytics", "IoT"]);
        expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
    });

    it("shows only the chosen status on each tab", async () => {
        const user = await renderScreen();
        await user.click(screen.getByRole("tab", { name: "Archived" }));
        expect(cardNames()).toEqual(["Legacy Domiciliary plan"]);
        await user.click(screen.getByRole("tab", { name: "Active" }));
        expect(cards()).toHaveLength(3);
    });

    it("shows the Figma empty state, which can start a plan", async () => {
        answerFigures({ monthlyRecurringRevenue: 0 });
        const user = await renderScreen({ plans: [] });
        expect(screen.getByText("No subscription plans yet")).toBeVisible();
        expect(figure("Monthly recurring revenue")).toHaveTextContent(/^₦0$/);
        await user.click(
            screen.getAllByRole("button", { name: "Create Plan" })[1],
        );
        expect(
            await screen.findByRole("dialog", {
                name: "Create Subscription Plan",
            }),
        ).toBeVisible();
    });

    it("creates a plan from the Archived tab and shows it first", async () => {
        const user = await renderScreen({ url: "?tab=archived" });
        await user.click(button("Create Plan"));
        const sheet = within(await screen.findByRole("dialog"));

        const submit = sheet.getByRole("button", { name: "Create Plan" });
        expect(submit).toHaveAttribute("aria-disabled", "true");

        await user.type(sheet.getByLabelText("Plan Name"), "Growth");
        expect(
            sheet.getByRole("button", { name: "Create Plan" }),
        ).not.toHaveAttribute("aria-disabled", "true");
        await user.type(sheet.getByLabelText("Visit Duration Cap"), "0");
        await user.click(sheet.getByRole("button", { name: "Create Plan" }));
        expect(
            await sheet.findByText("Enter a whole number, 1 or more"),
        ).toBeVisible();
        expect(sent).toEqual([]);

        await user.clear(sheet.getByLabelText("Visit Duration Cap"));
        await user.type(sheet.getByLabelText("Visit Duration Cap"), "1");
        await user.type(
            sheet.getByLabelText("Maximum Active Patients"),
            "1500",
        );
        await user.click(sheet.getByRole("switch", { name: "eMAR" }));
        await user.click(sheet.getByRole("button", { name: "Create Plan" }));

        await waitFor(() => expect(cardNames()[0]).toBe("Growth plan"), {
            timeout: 3000,
        });
        const created = card("Growth plan");
        expect(created).toHaveTextContent("No price yet");
        expect(created).toHaveTextContent("Max active patients: 1,500");
        expect(created).toHaveTextContent("Max active carers: No limit");
        expect(created).toHaveTextContent("Visit duration cap: 1 hr / visit");
        expect(within(created).getByText("eMAR")).toBeInTheDocument();
        expect(figure("Total plans")).toHaveTextContent(/^5$/);
        expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    });

    it("edits a plan, and only offers to save a real change", async () => {
        const user = await renderScreen();
        await user.click(button("Edit Plan, Starter plan"));
        const sheet = within(
            await screen.findByRole("dialog", {
                name: "Edit Subscription Plan",
            }),
        );
        expect(sheet.getByLabelText("Plan Name")).toHaveValue("Starter");
        expect(sheet.getByLabelText("Maximum Active Carers")).toHaveValue(
            "100",
        );
        const save = () => sheet.getByRole("button", { name: "Save Changes" });
        const emar = sheet.getByRole("switch", { name: "eMAR" });
        expect(emar).toBeChecked();
        expect(save()).toHaveAttribute("aria-disabled", "true");

        await user.click(emar);
        expect(save()).not.toHaveAttribute("aria-disabled", "true");
        await user.click(emar);
        expect(save()).toHaveAttribute("aria-disabled", "true");

        await user.click(sheet.getByRole("switch", { name: "Training & LMS" }));
        await user.click(save());
        await waitFor(
            () =>
                expect(
                    within(card("Starter plan")).getByText("LMS"),
                ).toBeInTheDocument(),
            { timeout: 3000 },
        );
        expect(card("Starter plan")).toHaveTextContent("₦75,000");
    });

    it("drops the edits on Cancel", async () => {
        const user = await renderScreen();
        await user.click(button("Edit Plan, Starter plan"));
        await user.type(await screen.findByLabelText("Plan Name"), " Two");
        await user.click(button("Cancel"));
        await waitFor(() =>
            expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
        );
        await user.click(button("Edit Plan, Starter plan"));
        expect(await screen.findByLabelText("Plan Name")).toHaveValue(
            "Starter",
        );
    });

    it("archives after a confirmation, and restores", async () => {
        const user = await renderScreen();
        await user.click(button("Archive Plan, Enterprise plan"));
        const dialog = within(await screen.findByRole("alertdialog"));
        expect(
            dialog.getByText(/The 2 organisations on it stay on it/),
        ).toBeInTheDocument();
        await user.click(dialog.getByRole("button", { name: "Archive plan" }));
        await waitFor(
            () => expect(figure("Active plans")).toHaveTextContent(/^2$/),
            { timeout: 3000 },
        );

        await user.click(
            await screen.findByRole("button", {
                name: "Restore Plan, Enterprise plan",
            }),
        );
        await user.click(
            within(await screen.findByRole("alertdialog")).getByRole("button", {
                name: "Restore plan",
            }),
        );
        await waitFor(
            () => expect(figure("Active plans")).toHaveTextContent(/^3$/),
            { timeout: 3000 },
        );
    });

    it("never lets the last active plan be archived", async () => {
        await renderScreen({ plans: PLANS_STUB.slice(2) });
        const archive = button("Archive Plan, Starter plan");
        expect(archive).toHaveAttribute("aria-disabled", "true");
        expect(archive).toHaveAccessibleDescription(
            "At least one plan must stay active",
        );
    });

    it("hides every write control without write access", async () => {
        await renderScreen({ permissions: ["SUBSCRIPTION_BILLING.read"] });
        expect(cards()).toHaveLength(4);
        expect(
            screen.queryByRole("button", {
                name: /Create|Edit|Archive|Restore/,
            }),
        ).not.toBeInTheDocument();
    });

    it("opens on the platform portal only", async () => {
        const tenant = stubAdminUser("anyone@careconnect.test");
        expect(
            resolveRouteAccess(
                "/plans",
                SUPER_ADMIN.permissions,
                SUPER_ADMIN.portal,
            ),
        ).toBe("allow");
        expect(
            resolveRouteAccess("/plans", tenant.permissions, tenant.portal),
        ).toBe("deny");
        expect(
            buildVisibleNav("PLATFORM", SUPER_ADMIN.permissions).map(
                entry => entry.label,
            ),
        ).toContain("Subscription Plans");
    });

    it("pages four plans at a time, and a new tab starts at page 1", async () => {
        const user = await renderScreen({
            plans: ["A", "B", "C", "D", "E"].map(id => planOf(id)),
        });
        expect(cards()).toHaveLength(4);
        expect(button("Previous")).toHaveAttribute("aria-disabled", "true");

        await user.click(button("Next"));
        expect(cardNames()).toEqual(["E plan"]);
        expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
        expect(button("Next")).toHaveAttribute("aria-disabled", "true");

        await user.click(screen.getByRole("tab", { name: "Active" }));
        expect(cards()).toHaveLength(4);
        expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    });

    it("falls back a page when the last card on it is archived", async () => {
        const user = await renderScreen({
            plans: ["A", "B", "C", "D", "E"].map(id => planOf(id)),
            url: "?tab=active&page=2",
        });
        await user.click(button("Archive Plan, E plan"));
        await user.click(
            within(await screen.findByRole("alertdialog")).getByRole("button", {
                name: "Archive plan",
            }),
        );
        await waitFor(
            () => expect(screen.getByText("Page 1 of 1")).toBeInTheDocument(),
            { timeout: 3000 },
        );
        expect(cardNames()).toEqual(["A plan", "B plan", "C plan", "D plan"]);
        // The Archive button is gone, so focus lands on the page title.
        await waitFor(() =>
            expect(screen.getByRole("heading", { level: 1 })).toHaveFocus(),
        );
    });

    it("words missing limits, prices and features", async () => {
        await renderScreen({
            plans: [
                planOf("Open", {
                    maxPatients: null,
                    maxCarers: null,
                    visitHoursCap: null,
                    features: [],
                    annualFee: null,
                }),
                planOf("Custom plan", {
                    features: ["NEW_THING", "SUPPORT"],
                    monthlyFee: null,
                    annualFee: null,
                }),
            ],
        });

        const open = card("Open plan");
        expect(open).toHaveTextContent("Max active patients: No limit");
        expect(open).toHaveTextContent("Max active carers: No limit");
        expect(open).toHaveTextContent("Visit duration cap: No limit");
        expect(within(open).getByText("None")).toBeInTheDocument();
        expect(open).toHaveTextContent("No annual price");

        // The name already ends in "plan", so the word is not repeated.
        const custom = card("Custom plan");
        expect(custom).toHaveTextContent("No price yet");
        expect(
            within(custom).getByRole("link", {
                name: "Set under billing rates",
            }),
        ).toHaveAttribute("href", "/billing");
        expect(within(open).queryByRole("link")).toBeNull();
        expect(
            within(custom)
                .getAllByRole("listitem")
                .slice(4)
                .map(tag => tag.textContent),
        ).toEqual(["Support", "New thing"]);
    });

    it.each([
        ["archived", "ACTIVE", "No archived plans"],
        ["active", "ARCHIVED", "No active plans"],
    ] as const)(
        "says so when the %s tab is empty",
        async (tab, status, title) => {
            await renderScreen({
                plans: [planOf("Only", { status })],
                url: `?tab=${tab}`,
            });
            expect(cards()).toHaveLength(0);
            expect(screen.getByText(title)).toBeInTheDocument();
            expect(
                screen.queryByText("No subscription plans yet"),
            ).not.toBeInTheDocument();
        },
    );

    it("shows a revenue the backend cannot give as not available", async () => {
        answerFigures({});
        await renderScreen();
        expect(figure("Monthly recurring revenue")).toHaveTextContent(
            "Not available",
        );
    });

    it.each([
        [0, "No organisation is on it."],
        [1, "The organisation on it stays on it."],
        [2, "The 2 organisations on it stay on it."],
    ])(
        "words the archive dialog for %i organisations",
        async (assignedTenants, words) => {
            const user = await renderScreen({
                plans: [planOf("A", { assignedTenants }), planOf("B")],
            });
            await user.click(button("Archive Plan, A plan"));
            expect(await screen.findByRole("alertdialog")).toHaveTextContent(
                words,
            );
        },
    );

    it("puts the newest plan first, whatever order the API uses", async () => {
        await renderScreen({
            plans: [
                planOf("Old", { createdAt: "2025-01-01T09:00:00Z" }),
                planOf("New", { createdAt: "2026-12-01T09:00:00Z" }),
            ],
        });
        expect(cardNames()).toEqual(["New plan", "Old plan"]);
    });

    it("reads a limit or a price the API leaves out as missing", async () => {
        const bare: Partial<Plan> = planOf("Bare");
        delete bare.maxCarers;
        delete bare.monthlyFee;
        await renderScreen({ plans: [bare as Plan] });
        expect(card("Bare plan")).toHaveTextContent(
            "Max active carers: No limit",
        );
        expect(card("Bare plan")).toHaveTextContent("No price yet");
    });

    it("offers Retry when the plans or the figures cannot be read", async () => {
        server.use(
            http.get(PLANS_URL, fail(400, "Plans are down")),
            http.get(`${PLANS_URL}/summary`, fail(400, "Figures are down")),
        );
        const user = await renderScreen();
        expect(screen.getByText("Plans are down")).toBeVisible();
        expect(screen.getByText("Figures are down")).toBeVisible();
        expect(screen.queryByText("No subscription plans yet")).toBeNull();

        server.resetHandlers();
        for (const retry of screen.getAllByRole("button", { name: /retry/i }))
            await user.click(retry);
        await waitFor(() => expect(cards()).toHaveLength(4));
        expect(figure("Total plans")).toHaveTextContent(/^4$/);
    });

    it("keeps the cards when a refresh fails, and drops them once refused", async () => {
        await renderScreen();
        let asked = 0;
        const answer = (status: number) => () => {
            asked += 1;
            return fail(status, "No")();
        };
        // Never fresh, so coming back to the tab asks for the figures again.
        server.use(http.get(`${PLANS_URL}/summary`, answer(400)));
        comeBack();
        await waitFor(() => expect(asked).toBe(1));
        expect(figure("Total plans")).toHaveTextContent(/^4$/);

        server.use(http.get(`${PLANS_URL}/summary`, answer(403)));
        comeBack();
        await waitFor(() =>
            expect(screen.queryByText("Total plans")).toBeNull(),
        );
    });

    it("shows no plans to an admin the API refuses", async () => {
        server.use(http.get(PLANS_URL, fail(403, "No")));
        await renderScreen();
        expect(cards()).toHaveLength(0);
        expect(screen.queryByRole("tab")).toBeNull();
    });
});

describe("PlansScreen: someone else's change", () => {
    const openStarter = async () => {
        const user = await renderScreen();
        await user.click(button("Edit Plan, Starter plan"));
        await user.type(await screen.findByLabelText("Plan Name"), " Two");
        return user;
    };
    const changeStarter = (changes: Partial<Plan>) => {
        const store = getMockStore();
        store.plans = store.plans.map(plan =>
            plan.id === STARTER.id ? { ...plan, ...changes } : plan,
        );
    };
    const starter = () =>
        getMockStore().plans.find(({ id }) => id === STARTER.id);
    const clash = () =>
        screen.findByRole("alertdialog", {
            name: "Someone else changed this record",
        });

    it("asks before saving over it, and Reload shows theirs", async () => {
        const user = await openStarter();
        changeStarter({ maxCarers: 150 });
        await user.click(button("Save Changes"));
        await clash();
        expect(sent).toEqual([]);

        await user.click(button("Reload"));
        await waitFor(() =>
            expect(screen.getByLabelText("Maximum Active Carers")).toHaveValue(
                "150",
            ),
        );
        expect(screen.getByLabelText("Plan Name")).toHaveValue("Starter");

        // The form now starts from their version, so this saves at once.
        await user.type(screen.getByLabelText("Plan Name"), " Two");
        await user.click(button("Save Changes"));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(starter()).toMatchObject({
            name: "Starter Two",
            maxCarers: 150,
        });
    });

    it("saves over it once the admin says so", async () => {
        const user = await openStarter();
        changeStarter({ maxCarers: 150 });
        await user.click(button("Save Changes"));
        await clash();
        await user.click(button("Save anyway"));
        // Worked out from their version, not from what the form opened with.
        const loss = await screen.findByRole("alertdialog", {
            name: "Take this away from organisations?",
        });
        expect(loss).toHaveTextContent(
            "Maximum active carers: from 150 to 100",
        );
        expect(sent).toEqual([]);
        await user.click(
            within(loss).getByRole("button", { name: "Save changes" }),
        );
        await waitFor(() =>
            expect(starter()).toMatchObject({
                name: "Starter Two",
                maxCarers: 100,
            }),
        );
        expect(sent).toEqual([`PUT /${STARTER.id}`]);
    });

    it("keeps a feature key the app does not know, also one added meanwhile", async () => {
        const user = await openStarter();
        changeStarter({ features: ["EMAR", "NEW_THING"] });
        await user.click(button("Save Changes"));
        await clash();
        await user.click(button("Save anyway"));
        await waitFor(() =>
            expect(starter()).toMatchObject({
                name: "Starter Two",
                features: ["EMAR", "NEW_THING"],
            }),
        );
    });

    it("sends nothing when an earlier save already went through", async () => {
        const user = await openStarter();
        changeStarter({ name: "Starter Two" });
        await user.click(button("Save Changes"));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(sent).toEqual([]);
        await waitFor(() => expect(cardNames()).toContain("Starter Two plan"));
    });

    it("saves nothing when the plan cannot be read again", async () => {
        const error = vi.spyOn(notify, "error");
        const user = await openStarter();
        server.use(http.get(`${PLANS_URL}/:id`, () => HttpResponse.error()));
        await user.click(button("Save Changes"));
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(sent).toEqual([]);
        expect(screen.getByLabelText("Plan Name")).toHaveValue("Starter Two");
    });

    it.each([
        ["is already archived", { status: "ARCHIVED" }],
        ["is gone", null],
    ] as const)("archives nothing when the plan %s", async (_, changes) => {
        const warning = vi.spyOn(notify, "warning");
        const user = await renderScreen();
        await user.click(button("Archive Plan, Starter plan"));
        const dialog = within(await screen.findByRole("alertdialog"));
        if (changes) changeStarter(changes);
        else
            getMockStore().plans = PLANS_STUB.filter(
                ({ id }) => id !== STARTER.id,
            );
        await user.click(dialog.getByRole("button", { name: "Archive plan" }));

        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(warning).toHaveBeenCalledWith(
            changes
                ? "Starter plan is already archived"
                : "Starter plan no longer exists",
            expect.any(String),
        );
        expect(sent).toEqual([]);
        expect(
            screen.queryByRole("button", {
                name: "Archive Plan, Starter plan",
            }),
        ).toBeNull();
    });

    it("keeps the last active plan when the others were archived meanwhile", async () => {
        const warning = vi.spyOn(notify, "warning");
        const user = await renderScreen();
        await user.click(button("Archive Plan, Starter plan"));
        const dialog = within(await screen.findByRole("alertdialog"));
        getMockStore().plans = PLANS_STUB.map(plan =>
            plan.id === STARTER.id ? plan : { ...plan, status: "ARCHIVED" },
        );
        await user.click(dialog.getByRole("button", { name: "Archive plan" }));
        await waitFor(() =>
            expect(warning).toHaveBeenCalledWith(
                "At least one plan must stay active",
                expect.any(String),
            ),
        );
        expect(sent).toEqual([]);
    });
});

describe("PlansScreen: taking something away", () => {
    const edit = async (plan: Plan, changes: Record<string, string>) => {
        const user = await renderScreen({ plans: [plan, planOf("Other")] });
        await user.click(button("Edit Plan, Big plan"));
        await screen.findByRole("dialog");
        for (const [label, value] of Object.entries(changes)) {
            await user.clear(screen.getByLabelText(label));
            if (value) await user.type(screen.getByLabelText(label), value);
        }
        return user;
    };
    const BIG = planOf("Big", { assignedTenants: 3, visitHoursCap: null });

    it("lists the losses, and Cancel keeps the edits", async () => {
        const user = await edit(BIG, {
            "Visit Duration Cap": "6",
            "Maximum Active Patients": "200",
        });
        await user.click(screen.getByRole("switch", { name: "eMAR" }));
        await user.click(button("Save Changes"));
        const dialog = await screen.findByRole("alertdialog", {
            name: "Take this away from organisations?",
        });
        expect(dialog).toHaveTextContent(
            "3 organisations are on this plan. Saving applies to them at once.",
        );
        expect(
            within(dialog)
                .getAllByRole("listitem")
                .map(line => line.textContent),
        ).toEqual([
            "Visit duration cap: from no limit to 6 hrs",
            "Maximum active patients: from 250 to 200",
            "eMAR is switched off",
        ]);

        await user.click(
            within(dialog).getByRole("button", { name: "Cancel" }),
        );
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(sent).toEqual([]);
        expect(screen.getByLabelText("Maximum Active Patients")).toHaveValue(
            "200",
        );

        await user.click(button("Save Changes"));
        await user.click(
            within(await screen.findByRole("alertdialog")).getByRole("button", {
                name: "Save changes",
            }),
        );
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(sent).toEqual(["PUT /Big"]);
    });

    it.each([
        ["nothing is lost", BIG, "", "300"],
        ["nobody is on the plan", { ...BIG, assignedTenants: 0 }, "5", "200"],
    ])("saves at once when %s", async (_, plan, carers, patients) => {
        const user = await edit(plan, {
            "Maximum Active Carers": carers,
            "Maximum Active Patients": patients,
        });
        await user.click(button("Save Changes"));
        await waitFor(() => expect(sent).toEqual(["PUT /Big"]));
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });
});

describe("PlansScreen: the loss question (AC-9)", () => {
    const LOSS = { name: "Take this away from organisations?" };
    /** Opens a plan with one organisation, and lowers its patient limit. */
    const lowerPatients = async () => {
        const user = await renderScreen({
            plans: [planOf("Solo", { assignedTenants: 1 }), planOf("Other")],
        });
        await user.click(button("Edit Plan, Solo plan"));
        const patients = await screen.findByLabelText(
            "Maximum Active Patients",
        );
        await user.clear(patients);
        await user.type(patients, "200");
        return user;
    };
    const assign = (assignedTenants: number) => {
        const store = getMockStore();
        store.plans = store.plans.map(plan => ({ ...plan, assignedTenants }));
    };

    it("words it for one organisation, and starts on Cancel", async () => {
        const user = await lowerPatients();
        await user.click(button("Save Changes"));
        const dialog = await screen.findByRole("alertdialog", LOSS);
        expect(dialog).toHaveTextContent(
            "1 organisation is on this plan. Saving applies to it at once.",
        );
        await waitFor(() =>
            expect(
                within(dialog).getByRole("button", { name: "Cancel" }),
            ).toHaveFocus(),
        );
    });

    it("counts the organisations on the plan now, not when the form opened", async () => {
        const user = await lowerPatients();
        assign(4);
        await user.click(button("Save Changes"));
        expect(await screen.findByRole("alertdialog", LOSS)).toHaveTextContent(
            "4 organisations are on this plan.",
        );
    });

    it("asks nothing when the last organisation left meanwhile", async () => {
        const user = await lowerPatients();
        assign(0);
        await user.click(button("Save Changes"));
        await waitFor(() => expect(sent).toEqual(["PUT /Solo"]));
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("keeps the edits and sends nothing on Escape, with focus back on Save", async () => {
        const user = await lowerPatients();
        await user.click(button("Save Changes"));
        await screen.findByRole("alertdialog", LOSS);
        await user.keyboard("{Escape}");
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(sent).toEqual([]);
        expect(screen.getByLabelText("Maximum Active Patients")).toHaveValue(
            "200",
        );
        await waitFor(() => expect(button("Save Changes")).toHaveFocus());
    });
});

describe("PlansScreen: a repeated name", () => {
    const TAKEN = "Another plan already has this name";
    const submitNew = async (name: string) => {
        const user = await renderScreen();
        await user.click(button("Create Plan"));
        const sheet = within(await screen.findByRole("dialog"));
        await user.type(sheet.getByLabelText("Plan Name"), name);
        return () =>
            user.click(sheet.getByRole("button", { name: "Create Plan" }));
    };

    it("is refused beside its box, whatever its capitals and spaces", async () => {
        const submit = await submitNew(" legacy   DOMICILIARY ");
        await submit();
        expect(await screen.findByText(TAKEN)).toBeVisible();
        expect(screen.getByLabelText("Plan Name")).toHaveAccessibleDescription(
            TAKEN,
        );
        expect(sent).toEqual([]);
    });

    it("sends nothing when the plans cannot be read", async () => {
        const error = vi.spyOn(notify, "error");
        const submit = await submitNew("Growth");
        server.use(http.get(PLANS_URL, () => HttpResponse.error()));
        await submit();
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "Nothing was saved",
                expect.any(String),
            ),
        );
        expect(sent).toEqual([]);
    });

    it("only matters when the name changes", async () => {
        const user = await renderScreen({
            plans: [planOf("Twin"), planOf("twin", { name: "twin" })],
        });
        await user.click(button("Edit Plan, Twin plan"));
        const carers = await screen.findByLabelText("Maximum Active Carers");
        await user.type(carers, "0");
        await user.click(button("Save Changes"));
        await waitFor(() => expect(sent).toEqual(["PUT /Twin"]));
    });

    it("is refused when renaming a plan to another's name", async () => {
        const user = await renderScreen();
        await user.click(button("Edit Plan, Starter plan"));
        const name = await screen.findByLabelText("Plan Name");
        await user.clear(name);
        await user.type(name, "enterprise");
        await user.click(button("Save Changes"));
        expect(await screen.findByText(TAKEN)).toBeVisible();
        expect(sent).toEqual([]);
    });
});

describe("PlansScreen: a save that fails", () => {
    const fillNewPlan = async () => {
        const user = await renderScreen();
        await user.click(button("Create Plan"));
        await user.type(await screen.findByLabelText("Plan Name"), "Growth");
        await user.type(screen.getByLabelText("Visit Duration Cap"), "5");
        await user.type(screen.getByLabelText("Maximum Active Carers"), "50");
        await user.type(screen.getByLabelText("Maximum Active Patients"), "90");
        return user;
    };
    const submit = () =>
        within(screen.getByRole("dialog")).getByRole("button", {
            name: "Create Plan",
        });

    it("sends a new plan once when the answer is lost, and looks for it", async () => {
        const error = vi.spyOn(notify, "error");
        const user = await fillNewPlan();
        server.use(
            http.post(PLANS_URL, () => {
                // It was saved, but the answer never arrives.
                getMockStore().plans = [planOf("Growth"), ...PLANS_STUB];
                return HttpResponse.error();
            }),
        );
        await user.click(submit());
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                expect.any(String),
            ),
        );
        expect(sent).toEqual(["POST "]);
        expect(screen.getByLabelText("Plan Name")).toHaveValue("Growth");
        await waitFor(() =>
            expect(figure("Total plans")).toHaveTextContent(/^5$/),
        );

        // Trying again finds the first one, so there is never a second copy.
        await user.click(submit());
        expect(
            await screen.findByText("Another plan already has this name"),
        ).toBeVisible();
        expect(sent).toEqual(["POST "]);
    });

    it("counts a lost edit as saved when it did go through (AC-12, AC-13)", async () => {
        const error = vi.spyOn(notify, "error");
        const user = await renderScreen();
        await user.click(button("Edit Plan, Starter plan"));
        await user.type(await screen.findByLabelText("Plan Name"), " Two");
        server.use(
            http.put(`${PLANS_URL}/:id`, () => {
                // It was saved, but the answer never arrives.
                const store = getMockStore();
                store.plans = store.plans.map(plan =>
                    plan.id === STARTER.id
                        ? { ...plan, name: "Starter Two" }
                        : plan,
                );
                return HttpResponse.error();
            }),
        );
        await user.click(button("Save Changes"));
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith(
                "We could not confirm this was saved.",
                expect.any(String),
            ),
        );
        expect(screen.getByLabelText("Plan Name")).toHaveValue("Starter Two");

        await user.click(button("Save Changes"));
        await waitFor(() =>
            expect(screen.queryByLabelText("Plan Name")).toBeNull(),
        );
        // One request, and nobody else is blamed for the change.
        expect(sent).toEqual([`PUT /${STARTER.id}`]);
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("shows a refused value beside its box", async () => {
        const user = await fillNewPlan();
        server.use(
            http.post(PLANS_URL, fail(422, "Use fewer carers on this plan.")),
        );
        await user.click(submit());
        expect(
            await screen.findByText("Use fewer carers on this plan."),
        ).toBeVisible();
        expect(
            screen.getByLabelText("Maximum Active Carers"),
        ).toHaveAccessibleDescription(/Use fewer carers/);
    });

    it("toasts a refusal about no box, and keeps the archive dialog open", async () => {
        const error = vi.spyOn(notify, "error");
        const user = await renderScreen();
        server.use(
            http.post(
                `${PLANS_URL}/:id/archive`,
                fail(422, "Not during billing."),
            ),
        );
        await user.click(button("Archive Plan, Starter plan"));
        await user.click(
            within(await screen.findByRole("alertdialog")).getByRole("button", {
                name: "Archive plan",
            }),
        );
        await waitFor(() =>
            expect(error).toHaveBeenCalledWith("Not during billing."),
        );
        expect(screen.getByRole("alertdialog")).toBeVisible();
    });
});
