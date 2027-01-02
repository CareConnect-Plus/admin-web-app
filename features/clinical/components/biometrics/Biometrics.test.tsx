import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    failWith,
    recordSaves,
    valueOf,
} from "@/features/clinical/components/clinical.test-utils";
import {
    READ_ONLY,
    button,
    choose,
    dialog,
    notFoundPage,
    patientNow,
    renderPatients,
    settled,
} from "@/features/patients/components/patients.test-utils";
import { mockPatientId } from "@/mocks/fixtures/patients";
import { server } from "@/mocks/node";

import { BiometricsScreen } from "./BiometricsScreen";
import { DeviceDetailScreen } from "./DeviceDetailScreen";

// covers: spec 0011 AC-3, AC-4, AC-21 to AC-24

const notify = vi.hoisted(() => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
}));
vi.mock("@/lib/notify", () => ({ notify }));

const nav = vi.hoisted(() => ({ search: "", push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => nav,
    usePathname: () => "/clinical/biometrics",
    useSearchParams: () => new URLSearchParams(nav.search),
}));

async function openPatient(n: number, email?: string) {
    nav.search = `patient=${mockPatientId(n)}`;
    const user = await renderPatients(<BiometricsScreen />, { email });
    await screen.findByText(/Linked devices \(\d\)/);
    await settled();
    return user;
}
async function openDevice(email?: string) {
    const user = await renderPatients(
        <DeviceDetailScreen deviceId={patientNow(128).devices[0].id} />,
        { email },
    );
    await screen.findByText("Device details");
    return user;
}

beforeEach(() => {
    vi.clearAllMocks();
    nav.search = "";
});
afterEach(() => server.events.removeAllListeners());

describe("BiometricsScreen", () => {
    it("asks for a patient first, and keeps only the id in the URL", async () => {
        const user = await renderPatients(<BiometricsScreen />);
        expect(await screen.findByText("No patient selected")).toBeVisible();
        await settled();
        await choose(user, "Select Patient", "Amina Okafor · PC-000128");
        expect(nav.replace).toHaveBeenCalledWith(
            `/clinical/biometrics?patient=${mockPatientId(128)}`,
            { scroll: false },
        );
    });

    it("lists linked devices first and counts only those", async () => {
        Object.assign(patientNow(128).devices[0], {
            status: "UNPAIRED",
            connectionStatus: "UNLINKED",
        });
        await openPatient(128);
        expect(screen.getByText("Linked devices (1)")).toBeVisible();
        expect(screen.getByText("Granted")).toBeVisible();
        const [linked, unlinked] = screen.getAllByRole("row").slice(1);
        expect(linked).toHaveTextContent("Glucose meter");
        expect(unlinked).toHaveTextContent("Blood pressure monitor");
        expect(unlinked).toHaveTextContent("Unlinked");
    });

    it("says when the patient is unknown", async () => {
        nav.search = "patient=nobody";
        await renderPatients(<BiometricsScreen />);
        expect(await screen.findByText("Patient not found")).toBeVisible();
    });

    it("hides the devices once access is refused", async () => {
        failWith("get", "/biometrics/:id", 403, "PERMISSION_DENIED");
        nav.search = `patient=${mockPatientId(128)}`;
        await renderPatients(<BiometricsScreen />);
        expect(
            await screen.findByText("You don't have access to this."),
        ).toBeVisible();
    });

    const link = async (
        user: Awaited<ReturnType<typeof openPatient>>,
        ref: string,
    ) => {
        await user.click(button("Link Device"));
        const box = await dialog("Link device");
        await choose(user, "Device Type", "Pulse oximeter");
        await user.type(box.getByLabelText("Device ID"), ref);
        await user.click(box.getByRole("button", { name: "Link Device" }));
        return box;
    };

    it("links a device with any ID", async () => {
        const user = await openPatient(128);
        await link(user, "any id 7");
        expect(await screen.findByText("Linked devices (3)")).toBeVisible();
        expect(screen.getByText("any id 7")).toBeVisible();
    });

    it("refuses an inactivity limit over 720 hours (AC-22)", async () => {
        const user = await openPatient(128);
        const saves = recordSaves();
        await user.click(button("Link Device"));
        const box = await dialog("Link device");
        await choose(user, "Device Type", "Thermometer");
        await user.type(box.getByLabelText("Device ID"), "TH-9");
        const hours = box.getByLabelText(/Inactivity Alert Threshold/);
        await user.clear(hours);
        await user.type(hours, "721");
        await user.click(box.getByRole("button", { name: "Link Device" }));
        expect(
            await box.findByText("Enter a whole number of hours from 1 to 720"),
        ).toBeVisible();
        expect(saves).toEqual([]);
    });

    it("offers all five device types (AC-22)", async () => {
        const user = await openPatient(128);
        await user.click(button("Link Device"));
        await dialog("Link device");
        await user.click(screen.getByLabelText("Device Type"));
        await screen.findByRole("option", { name: "Thermometer" });
        expect(
            screen.getAllByRole("option").map(option => option.textContent),
        ).toEqual([
            "Blood pressure monitor",
            "Glucose meter",
            "Pulse oximeter",
            "Thermometer",
            "Weight scale",
        ]);
    });

    it("explains missing consent and an ID in use apart", async () => {
        const user = await openPatient(128);
        const consent = patientNow(128).consents.find(
            ({ code }) => code === "DEVICE_DATA_INTEGRATION",
        )!;
        consent.status = "WITHDRAWN";
        const box = await link(user, patientNow(119).devices[0].deviceRef!);
        await waitFor(() =>
            expect(notify.error).toHaveBeenLastCalledWith(
                expect.stringContaining("has not given consent"),
            ),
        );
        consent.status = "ACTIVE";
        await user.click(box.getByRole("button", { name: "Link Device" }));
        await waitFor(() =>
            expect(notify.error).toHaveBeenLastCalledWith(
                expect.stringContaining("already linked to a patient"),
            ),
        );
        expect(box.getByLabelText("Device ID")).toBeVisible();
    });

    it("hides Link Device from a reader", async () => {
        await openPatient(128, READ_ONLY);
        expect(
            screen.queryByRole("button", { name: "Link Device" }),
        ).toBeNull();
    });
});

describe("DeviceDetailScreen", () => {
    it("shows the device's state, battery, reading and alerts", async () => {
        Object.assign(patientNow(128).devices[0], {
            connectionStatus: "INACTIVE",
            batteryPercent: 42,
            lastReading: "128/82 mmHg",
            alerts: 2,
        });
        await openDevice();
        expect(screen.getByText("Inactivity threshold reached")).toBeVisible();
        expect(valueOf("Battery")).toHaveTextContent("42%");
        expect(valueOf("Alerts")).toHaveTextContent("2 alerts");
        expect(valueOf("Last successful reading")).toHaveTextContent(
            /^128\/82 mmHg · /,
        );
        expect(valueOf("Patient")).toHaveTextContent("Amina Okafor");
        expect(screen.getByText("Device linked")).toBeVisible();
    });

    it("changes the inactivity limit, and asks if someone else did", async () => {
        const user = await openDevice();
        const [device] = patientNow(128).devices;
        const hours = screen.getByLabelText(/Inactivity Alert Threshold/);
        await user.clear(hours);
        await user.type(hours, "721");
        await user.click(button("Save threshold"));
        expect(
            await screen.findByText(
                "Enter a whole number of hours from 1 to 720",
            ),
        ).toBeVisible();

        await user.clear(hours);
        await user.type(hours, "48");
        await user.click(button("Save threshold"));
        await waitFor(() => expect(device.inactivityHours).toBe(48));
        await waitFor(() =>
            expect(button("Save threshold")).toHaveAttribute(
                "aria-disabled",
                "true",
            ),
        );

        device.inactivityHours = 12;
        await user.clear(hours);
        await user.type(hours, "36");
        await user.click(button("Save threshold"));
        const clash = within(await screen.findByRole("alertdialog"));
        await user.click(clash.getByRole("button", { name: "Reload" }));
        await waitFor(() => expect(hours).toHaveValue("12"));
    });

    it("offers only Reload when a colleague unlinked it (AC-24)", async () => {
        const user = await openDevice();
        const saves = recordSaves();
        Object.assign(patientNow(128).devices[0], {
            status: "UNPAIRED",
            connectionStatus: "UNLINKED",
        });
        const hours = screen.getByLabelText(/Inactivity Alert Threshold/);
        await user.clear(hours);
        await user.type(hours, "36");
        await user.click(button("Save threshold"));
        const clash = within(await screen.findByRole("alertdialog"));
        expect(clash.queryByRole("button", { name: "Save anyway" })).toBeNull();
        await user.click(clash.getByRole("button", { name: "Reload" }));
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: "Save threshold" }),
            ).toBeNull(),
        );
        expect(saves).toEqual([]);
    });

    it("keeps the device linked when unlinking is cancelled (AC-23)", async () => {
        const user = await openDevice();
        const saves = recordSaves();
        await user.click(button("Unlink device"));
        const box = await dialog("Unlink biometric device?");
        await user.click(box.getByRole("button", { name: "Cancel" }));
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull(),
        );
        expect(saves).toEqual([]);
        expect(patientNow(128).devices[0].status).toBe("ACTIVE");
    });

    it("unlinks the device and goes back to the patient", async () => {
        const user = await openDevice();
        await user.click(button("Unlink device"));
        const box = await dialog("Unlink biometric device?");
        await user.click(box.getByRole("button", { name: "Unlink" }));
        await waitFor(() =>
            expect(nav.push).toHaveBeenCalledWith(
                `/clinical/biometrics?patient=${mockPatientId(128)}`,
            ),
        );
        expect(patientNow(128).devices[0].status).toBe("UNPAIRED");
        // The page left behind has no controls any more.
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: "Save threshold" }),
            ).toBeNull(),
        );
        expect(
            screen.queryByRole("button", { name: "Unlink device" }),
        ).toBeNull();
    });

    it("gives a reader no controls", async () => {
        const saves = recordSaves();
        await openDevice(READ_ONLY);
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(
            screen.queryByRole("button", { name: "Unlink device" }),
        ).toBeNull();
        expect(saves).toEqual([]);
    });

    it("shows the not found page for an unknown device", async () => {
        await renderPatients(<DeviceDetailScreen deviceId="nothing" />);
        expect(await notFoundPage()).toBeVisible();
    });
});
