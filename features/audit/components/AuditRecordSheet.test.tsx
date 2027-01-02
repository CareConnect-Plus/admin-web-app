import * as React from "react";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { AuditRecord } from "@/features/audit/types";
import { ApiClientError } from "@/lib/api/errors";
import { createTestQueryClient } from "@/lib/test/TestProviders";
import { MOCK_AUDIT_LOG } from "@/mocks/fixtures/audit";

import { AuditRecordSheet } from "./AuditRecordSheet";

// covers: spec 0020 AC-4 (the record, and focus on close), AC-5 (read only),
// AC-11 (missing, failed and loading records). Figma 4604:119950

const FIRST = MOCK_AUDIT_LOG[0];

/** A page with one View button that opens whatever `read` answers with. */
async function open(read: () => Promise<AuditRecord>) {
    function Page() {
        const [shown, setShown] = React.useState(false);
        const query = useQuery({ queryKey: ["record"], queryFn: read });
        return (
            <>
                <button onClick={() => setShown(true)}>View</button>
                <AuditRecordSheet
                    open={shown}
                    exists
                    query={query}
                    onClose={() => setShown(false)}
                />
            </>
        );
    }
    render(
        <QueryClientProvider client={createTestQueryClient()}>
            <Page />
        </QueryClientProvider>,
    );
    const user = userEvent.setup();
    const view = screen.getByRole("button", { name: "View" });
    await user.click(view);
    return { user, view, sheet: within(await screen.findByRole("dialog")) };
}
const answers = (record: AuditRecord) => open(async () => record);
const fails = (status: number) =>
    open(async () => {
        throw new ApiClientError({ status, code: "OOPS", message: "Oops" });
    });

describe("AuditRecordSheet", () => {
    it.each(["Escape", "Close"])(
        "gives focus back to the control that opened it on %s",
        async how => {
            const { user, view, sheet } = await answers(FIRST);
            if (how === "Escape") await user.keyboard("{Escape}");
            else await user.click(sheet.getByRole("button", { name: "Close" }));

            await waitFor(() => expect(view).toHaveFocus());
            expect(screen.queryByRole("dialog")).toBeNull();
        },
    );

    it("keeps Tab inside, with nothing to change or delete", async () => {
        const { user, sheet } = await answers(FIRST);
        await sheet.findByText("max_api_latency_ms");
        expect(sheet.getAllByRole("button")).toHaveLength(1);
        for (const role of ["textbox", "checkbox", "combobox"])
            expect(sheet.queryByRole(role)).toBeNull();

        await user.tab();
        await user.tab();
        expect(
            screen.getByRole("button", { name: "View", hidden: true }),
        ).not.toHaveFocus();
    });

    it("marks a field that kept its value", async () => {
        const { sheet } = await answers(MOCK_AUDIT_LOG[1]);
        const card = (await sheet.findByText("plan_code")).closest("section")!;
        expect(within(card).getByText("Unchanged")).toBeInTheDocument();
    });

    it("says when there is no earlier value", async () => {
        const { sheet } = await answers(MOCK_AUDIT_LOG[5]);
        expect(await sheet.findAllByText("Not recorded")).toHaveLength(2);
    });

    it("says when no field changed", async () => {
        const { sheet } = await answers({ ...FIRST, changes: [] });
        expect(
            await sheet.findByText("This event changed no fields."),
        ).toBeInTheDocument();
    });

    it("shows the entity's id when it has no name", async () => {
        const { sheet } = await answers({
            ...FIRST,
            event: {
                ...FIRST.event,
                entity: "TENANT",
                entityName: null,
                entityId: "TEN-9",
            },
        });
        expect(await sheet.findByText("TEN-9")).toBeInTheDocument();
        expect(sheet.getByText("Tenant")).toBeInTheDocument();
    });

    it("says it is loading until the answer is in", async () => {
        const { sheet } = await open(() => new Promise(() => {}));
        expect(sheet.getByRole("status")).toHaveTextContent(
            "Loading audit record",
        );
    });

    it.each([400, 404])("reads a %i as a record not found", async status => {
        const { sheet } = await fails(status);
        expect(
            await sheet.findByText("This audit record could not be found"),
        ).toBeInTheDocument();
        expect(sheet.queryByRole("button", { name: "Retry" })).toBeNull();
    });

    it("offers Retry for a server error", async () => {
        const { sheet } = await fails(500);
        expect(
            await sheet.findByRole("button", { name: "Retry" }),
        ).toBeInTheDocument();
    });
});
