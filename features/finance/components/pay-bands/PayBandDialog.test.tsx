import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    finance,
    loseAnswer,
    recordBodies,
    recordSaves,
} from "@/features/finance/components/finance.test-utils";
import { dayFromToday, todayInLagos } from "@/features/finance/lib/days";
import {
    READ_ONLY,
    button,
    dialog,
    findButton,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import type { PayBandInput } from "@/features/finance/types";
import { MOCK_STAFF_TYPES, mockPayBandId } from "@/mocks/fixtures/finance";
import { server } from "@/mocks/node";

import { PayBandDetailScreen } from "./PayBandDetailScreen";
import { PayBandsScreen } from "./PayBandsScreen";

// covers: spec 0010 AC-4, AC-6, AC-24, AC-26

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

async function openAdd() {
    const user = await renderPatients(<PayBandsScreen />);
    await user.click(await findButton("Pay Band"));
    return { user, box: await dialog("Add Pay Band") };
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => server.events.removeAllListeners());

describe("the pay band window", () => {
    it("offers every active staff type, and sends the ticked ones", async () => {
        const { user, box } = await openAdd();
        const [first, second] = MOCK_STAFF_TYPES;
        await box.findByRole("checkbox", { name: first.name });
        expect(box.getAllByRole("checkbox")).toHaveLength(
            MOCK_STAFF_TYPES.length,
        );
        await user.type(box.getByLabelText(/Pay Band Name/), "Night Band");
        await user.type(box.getByLabelText(/Hourly Rate/), "3,200.50");
        await user.click(box.getByText(second.name));
        await user.click(box.getByText(first.name));
        const bodies = recordBodies<PayBandInput>("/pay-bands");
        await user.click(box.getByRole("button", { name: "Save Pay Band" }));
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(bodies).toEqual([
            expect.objectContaining({
                name: "Night Band",
                hourlyRate: 3200.5,
                staffTypeIds: [first.id, second.id],
            }),
        ]);
    });

    it("asks for at least one staff type before it saves", async () => {
        const { user, box } = await openAdd();
        await box.findByRole("checkbox", { name: MOCK_STAFF_TYPES[0].name });
        await user.type(box.getByLabelText(/Pay Band Name/), "Night Band");
        await user.type(box.getByLabelText(/Hourly Rate/), "3200");
        const saves = recordSaves();
        await user.click(box.getByRole("button", { name: "Save Pay Band" }));
        expect(
            await box.findByText("Choose at least one staff type"),
        ).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("opens with the saved types ticked, and keeps the rate when only they change", async () => {
        const id = mockPayBandId(1);
        const saved = finance()
            .payBands.find(({ payBand }) => payBand.id === id)!
            .payBand.staffTypes.map(type => type.id);
        const added = MOCK_STAFF_TYPES.find(type => !saved.includes(type.id))!;
        const user = await renderPatients(<PayBandDetailScreen id={id} />);
        await user.click(await screen.findByRole("button", { name: /Edit/ }));
        const box = await dialog("Edit Pay Band");
        const extra = await box.findByRole("checkbox", { name: added.name });
        for (const type of MOCK_STAFF_TYPES) {
            const tick = box.getByRole("checkbox", { name: type.name });
            if (saved.includes(type.id)) expect(tick).toBeChecked();
            else expect(tick).not.toBeChecked();
        }
        await user.click(extra);
        const bodies = recordBodies<PayBandInput>("/pay-bands");
        await user.click(box.getByRole("button", { name: "Save Pay Band" }));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0].staffTypeIds?.toSorted()).toEqual(
            [...saved, added.id].toSorted(),
        );
        expect(bodies[0]).not.toHaveProperty("effectiveDate");
    });

    it("says so when there is no staff type to choose", async () => {
        server.use(
            http.get("*/api/v1/admin/tenant/options/staff-types", () =>
                HttpResponse.json([]),
            ),
        );
        const { box } = await openAdd();
        expect(
            await box.findByText(
                "There are no active staff types yet. Add one first.",
            ),
        ).toBeVisible();
    });
});

const BAND = mockPayBandId(1);
const bandNow = () =>
    finance().payBands.find(({ payBand }) => payBand.id === BAND)!;
async function openEdit() {
    const user = await renderPatients(<PayBandDetailScreen id={BAND} />);
    await user.click(await findButton("Edit"));
    const box = await dialog("Edit Pay Band");
    await box.findByRole("checkbox", { name: MOCK_STAFF_TYPES[0].name });
    const save = () =>
        user.click(box.getByRole("button", { name: "Save Pay Band" }));
    return { user, box, save };
}

describe("a new rate (AC-24)", () => {
    it("asks for a start day only once the rate changed, and starts today", async () => {
        const { user, box, save } = await openEdit();
        expect(box.queryByLabelText(/Rate Starts On/)).toBeNull();
        const rate = box.getByLabelText(/Hourly Rate/);
        await user.clear(rate);
        await user.type(rate, "3000");
        expect(box.getByLabelText(/Rate Starts On/)).toBeVisible();
        expect(
            box.getByText(
                "The new rate applies to visits that finish after it starts.",
            ),
        ).toBeVisible();
        const bodies = recordBodies<PayBandInput>("/pay-bands");
        await save();
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0]).toMatchObject({
            hourlyRate: 3000,
            effectiveDate: todayInLagos(),
        });
    });

    it("shows a rate that is still to start as scheduled", async () => {
        const [rate] = bandNow().rateHistory;
        bandNow().rateHistory.unshift({
            ...rate,
            hourlyRate: 9000,
            effectiveDate: dayFromToday(10),
            current: false,
        });
        await renderPatients(<PayBandDetailScreen id={BAND} />);
        expect(await screen.findByText("Scheduled")).toBeVisible();
        expect(screen.getByText("₦9,000.00")).toBeVisible();
    });
});

describe("saving a pay band", () => {
    it("says beside the name that another band has it", async () => {
        const { user, box, save } = await openEdit();
        const name = box.getByLabelText(/Pay Band Name/);
        await user.clear(name);
        const other = finance().payBands.find(
            ({ payBand }) => payBand.id !== BAND,
        )!;
        await user.type(name, other.payBand.name);
        await save();
        expect(
            await box.findByText("Another pay band already has this name."),
        ).toBeVisible();
        expect(name).toBeInvalid();
    });

    it("says it may have been saved after a lost answer, and keeps what was typed (AC-6)", async () => {
        const { user, box } = await openAdd();
        await user.click(
            await box.findByRole("checkbox", {
                name: MOCK_STAFF_TYPES[0].name,
            }),
        );
        await user.type(box.getByLabelText(/Pay Band Name/), "Night Band");
        await user.type(box.getByLabelText(/Hourly Rate/), "3200");
        loseAnswer("post", "/pay-bands");
        const saves = recordSaves();
        await user.click(box.getByRole("button", { name: "Save Pay Band" }));
        expect(
            await box.findByText("This pay band may have been saved"),
        ).toBeVisible();
        expect(saves).toEqual(["POST /pay-bands"]);
        expect(box.getByLabelText(/Pay Band Name/)).toHaveValue("Night Band");
    });
});

describe("a pay band that someone else changed (AC-26)", () => {
    it("asks first, and saves over it only when told to", async () => {
        const { user, save } = await openEdit();
        bandNow().payBand.name = "Renamed by Kemi";
        const saves = recordSaves();
        await save();
        await screen.findByRole("alertdialog");
        expect(saves).toEqual([]);
        await user.click(button("Save anyway"));
        await waitFor(() => expect(saves).toHaveLength(1));
    });

    /** A colleague gives the band a new rate, from today. */
    const raiseRate = (hourlyRate: number) => {
        const { payBand, rateHistory } = bandNow();
        for (const rate of rateHistory) rate.current = false;
        rateHistory.unshift({
            ...rateHistory[0],
            hourlyRate,
            effectiveDate: todayInLagos(),
            current: true,
        });
        payBand.hourlyRate = hourlyRate;
    };

    it("keeps their new rate after Save anyway when only the name was changed", async () => {
        const { user, box, save } = await openEdit();
        await user.type(box.getByLabelText(/Pay Band Name/), " Plus");
        raiseRate(3100);
        const bodies = recordBodies<PayBandInput>("/pay-bands");
        await save();
        await screen.findByRole("alertdialog");
        await user.click(button("Save anyway"));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0]).toMatchObject({
            name: "Senior Carer Band Plus",
            hourlyRate: 3100,
        });
        expect(bodies[0]).not.toHaveProperty("effectiveDate");
        await waitFor(() => expect(notify.success).toHaveBeenCalled());
        expect(bandNow().payBand.hourlyRate).toBe(3100);
        expect(bandNow().rateHistory).toHaveLength(2);
    });

    it("replaces their rate after Save anyway when the admin typed one", async () => {
        const { user, box, save } = await openEdit();
        const rate = box.getByLabelText(/Hourly Rate/);
        await user.clear(rate);
        await user.type(rate, "2800");
        raiseRate(3100);
        const bodies = recordBodies<PayBandInput>("/pay-bands");
        await save();
        await screen.findByRole("alertdialog");
        await user.click(button("Save anyway"));
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0]).toMatchObject({
            hourlyRate: 2800,
            effectiveDate: todayInLagos(),
        });
    });

    it("shows their values after Reload, and saves nothing", async () => {
        const { user, save } = await openEdit();
        bandNow().payBand.name = "Renamed by Kemi";
        const saves = recordSaves();
        await save();
        await screen.findByRole("alertdialog");
        await user.click(button("Reload"));
        expect(
            await screen.findByDisplayValue("Renamed by Kemi"),
        ).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("offers only Reload once it is archived", async () => {
        const { save } = await openEdit();
        bandNow().payBand.status = "ARCHIVED";
        await save();
        await screen.findByRole("alertdialog");
        expect(
            screen.queryByRole("button", { name: "Save anyway" }),
        ).toBeNull();
    });
});

describe("archiving a pay band (AC-24)", () => {
    it("asks first, and then offers nothing more", async () => {
        const user = await renderPatients(<PayBandDetailScreen id={BAND} />);
        const saves = recordSaves();
        await user.click(await findButton("Archive"));
        const box = await dialog("Archive Senior Carer Band?");
        expect(saves).toEqual([]);
        await user.click(box.getByRole("button", { name: "Archive Pay Band" }));
        await waitFor(() => expect(bandNow().payBand.status).toBe("ARCHIVED"));
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: /Archive|Edit/ }),
            ).toBeNull(),
        );
    });

    it("is not offered to a reader (AC-4)", async () => {
        await renderPatients(<PayBandDetailScreen id={BAND} />, {
            email: READ_ONLY,
        });
        await screen.findByRole("table", { name: "Rate history" });
        expect(
            screen.queryByRole("button", { name: /Archive|Edit/ }),
        ).toBeNull();
    });
});
