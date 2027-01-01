import { screen, waitFor } from "@testing-library/react";
import { http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { HealthAnswer } from "@/features/patients/api/registerPatient";
import {
    button,
    dialog,
    patientNow,
    renderPatients,
} from "@/features/patients/components/patients.test-utils";
import { apiUrl } from "@/lib/api/url";
import { mockPatientId } from "@/mocks/fixtures/patients";
import { server } from "@/mocks/node";
import { apiError } from "@/mocks/respond";

import { UnsavedAnswers } from "./UnsavedAnswers";

// covers: spec 0031 AC-23

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async original => ({
    ...(await original<typeof import("next/navigation")>()),
    useRouter: () => ({ push }),
}));

const answer = (label: string) => ({
    label,
    key: `condition|${label.toLowerCase()}`,
    save: vi.fn<HealthAnswer["save"]>(async () => {}),
});
const open = (unsaved: HealthAnswer[]) =>
    renderPatients(
        <UnsavedAnswers
            created={{
                patient: patientNow(128).detail,
                inviteExpiresAt: null,
                devInviteLink: null,
                emailSent: true,
                saved: [],
                unsaved,
            }}
        />,
    );

beforeEach(() => {
    push.mockClear();
});

describe("UnsavedAnswers", () => {
    it("drops what saved from the list and keeps the rest", async () => {
        const [asthma, stroke] = [answer("Asthma"), answer("Stroke")];
        stroke.save.mockRejectedValue(new Error("Later"));
        const user = await open([asthma, stroke]);
        await user.click(button("Try again"));

        expect(await screen.findByRole("alert")).toHaveTextContent(
            "Some details still did not save. Try again.",
        );
        expect(screen.getByText("Stroke")).toBeVisible();
        expect(screen.queryByText("Asthma")).not.toBeInTheDocument();

        await user.click(button("Try again"));
        await waitFor(() => expect(stroke.save).toHaveBeenCalledTimes(2));
        expect(asthma.save).toHaveBeenCalledOnce();
    });

    it("sends nothing, and says so, when it cannot check first", async () => {
        server.use(
            http.get(
                apiUrl("/api/v1/admin/tenant/patients/:id/health-profile"),
                () => apiError(403, "FORBIDDEN", "No."),
            ),
        );
        const asthma = answer("Asthma");
        const user = await open([asthma]);
        await user.click(button("Try again"));
        expect(await screen.findByRole("alert")).toHaveTextContent(
            "nothing was sent",
        );
        expect(asthma.save).not.toHaveBeenCalled();
        expect(screen.getByText("Asthma")).toBeVisible();
    });

    it("leaves only after you confirm", async () => {
        const user = await open([answer("Asthma")]);
        await user.click(button("Leave"));
        const leave = await dialog("Leave without saving these?");
        expect(push).not.toHaveBeenCalled();
        await user.click(leave.getByRole("button", { name: "Leave" }));
        await waitFor(() => expect(push).toHaveBeenCalledWith("/patients"));
    });

    it("opens the health profile in a new tab, so the list stays", async () => {
        await open([answer("Asthma")]);
        const link = screen.getByRole("link", { name: /Open health profile/ });
        expect(link).toHaveAttribute(
            "href",
            `/patients/${mockPatientId(128)}?tab=health`,
        );
        expect(link).toHaveAttribute("target", "_blank");
    });
});
