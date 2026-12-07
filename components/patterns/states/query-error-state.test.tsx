import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ApiClientError } from "@/lib/api/errors";

import { QueryErrorState } from "./query-error-state";

// covers: spec 0006 AC-10 (403 / PERMISSION_DENIED shows access denied with
// no retry; anything else shows the error with Retry)

const error = (status: number | null, code: string, message = "Boom.") =>
    new ApiClientError({ status, code, message });

describe("QueryErrorState", () => {
    it.each([
        ["a 403", error(403, "FORBIDDEN")],
        ["PERMISSION_DENIED", error(400, "PERMISSION_DENIED")],
    ])("shows access denied with no Retry for %s", (_label, failure) => {
        render(<QueryErrorState error={failure} onRetry={vi.fn()} />);

        expect(
            screen.getByText("You don't have access to this."),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole("button", { name: /retry/i }),
        ).not.toBeInTheDocument();
    });

    it("shows the error message and a Retry that calls onRetry for a 500", async () => {
        const user = userEvent.setup();
        const onRetry = vi.fn();
        render(
            <QueryErrorState
                error={error(500, "UNKNOWN", "Something went wrong.")}
                onRetry={onRetry}
            />,
        );

        expect(screen.getByText("Something went wrong.")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Retry" }));

        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it("calls onRetry with no arguments, so a refetch gets no click event", async () => {
        const user = userEvent.setup();
        const onRetry = vi.fn();
        render(
            <QueryErrorState
                error={error(null, "NETWORK")}
                onRetry={onRetry}
            />,
        );

        await user.click(screen.getByRole("button", { name: "Retry" }));

        expect(onRetry).toHaveBeenCalledWith();
    });

    it("uses a custom title when given", () => {
        render(
            <QueryErrorState
                error={error(500, "UNKNOWN")}
                onRetry={vi.fn()}
                title="We could not load roles"
            />,
        );

        expect(screen.getByText("We could not load roles")).toBeInTheDocument();
    });

    it("lets the keyboard reach Retry", async () => {
        const user = userEvent.setup();
        render(
            <QueryErrorState error={error(502, "UNKNOWN")} onRetry={vi.fn()} />,
        );

        await user.tab();

        expect(screen.getByRole("button", { name: "Retry" })).toHaveFocus();
    });
});
