import { MutationObserver } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api/client";
import { ApiClientError, sessionEndedError } from "@/lib/api/errors";
import { apiUrl } from "@/lib/api/url";
import { notify } from "@/lib/notify";
import { server } from "@/mocks/node";
import { createQueryClient } from "@/providers/QueryProvider";

// covers: spec 0006 AC-11 (failed mutations toast unless opted out),
// AC-12 (queries retry once on 5xx/network only; mutations never retry)

const PATH = "/api/v1/admin/test/thing";

/** Answers every call to the test path with `status`, counting the calls. */
function answerWith(status: number | "network") {
    const calls = { count: 0 };
    server.use(
        http.get(apiUrl(PATH), () => {
            calls.count += 1;
            return status === "network"
                ? HttpResponse.error()
                : HttpResponse.json(
                      { error: "E", message: `status ${status}` },
                      { status },
                  );
        }),
    );
    return calls;
}

/** The app's query client, with no wait between retries. */
function client() {
    const queryClient = createQueryClient();
    queryClient.setDefaultOptions({
        ...queryClient.getDefaultOptions(),
        queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
    });
    return queryClient;
}

const fetchThing = () =>
    client().fetchQuery({
        queryKey: ["thing"],
        queryFn: () => apiClient.get(PATH, { skipAuth: true }),
    });

beforeEach(() => {
    vi.spyOn(notify, "error").mockReturnValue("toast");
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("query retries", () => {
    it("runs a query that gets 500 twice", async () => {
        const calls = answerWith(500);

        await expect(fetchThing()).rejects.toMatchObject({ status: 500 });
        expect(calls.count).toBe(2);
    });

    it("runs a query that hits a network failure twice", async () => {
        const calls = answerWith("network");

        await expect(fetchThing()).rejects.toMatchObject({ code: "NETWORK" });
        expect(calls.count).toBe(2);
    });

    it.each([400, 403, 404])("runs a query that gets %i once", async status => {
        const calls = answerWith(status);

        await expect(fetchThing()).rejects.toMatchObject({ status });
        expect(calls.count).toBe(1);
    });

    it("keeps data fresh for a minute and refetches on focus", () => {
        const queries = createQueryClient().getDefaultOptions().queries;

        expect(queries?.staleTime).toBe(60_000);
        expect(queries?.refetchOnWindowFocus).toBe(true);
    });
});

describe("mutations", () => {
    function mutate(error: ApiClientError, meta?: Record<string, unknown>) {
        const mutationFn = vi.fn().mockRejectedValue(error);
        const observer = new MutationObserver(createQueryClient(), {
            mutationFn,
            meta,
        });
        return {
            mutationFn,
            done: observer.mutate(undefined).catch(() => undefined),
        };
    }

    const serverError = new ApiClientError({
        status: 500,
        code: "UNKNOWN",
        message: "Something went wrong. Please try again.",
    });

    it("never retries, even on a 5xx", async () => {
        const { mutationFn, done } = mutate(serverError);

        await done;

        expect(mutationFn).toHaveBeenCalledTimes(1);
    });

    it("toasts the error message when a mutation fails", async () => {
        const { done } = mutate(
            new ApiClientError({
                status: 409,
                code: "ROLE_NAME_TAKEN",
                message: "A role with this name already exists.",
            }),
        );

        await done;

        expect(notify.error).toHaveBeenCalledTimes(1);
        expect(notify.error).toHaveBeenCalledWith(
            "A role with this name already exists.",
        );
    });

    it("does not toast with meta: { toast: false }", async () => {
        const { done } = mutate(serverError, { toast: false });

        await done;

        expect(notify.error).not.toHaveBeenCalled();
    });

    it("does not toast when the session ended (that has its own toast)", async () => {
        const { done } = mutate(sessionEndedError());

        await done;

        expect(notify.error).not.toHaveBeenCalled();
    });
});
