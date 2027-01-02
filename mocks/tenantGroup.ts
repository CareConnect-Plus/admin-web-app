import { http, HttpResponse } from "msw/http";

import type { Permission } from "@/features/permissions/types";
import type { Page } from "@/lib/api/types";
import { apiUrl } from "@/lib/api/url";
import { toIsoDate } from "@/lib/format";
import { mockCaller, requirePermission, type Caller } from "@/mocks/caller";
import { apiError, mockLatency } from "@/mocks/respond";

/*
 * What the mocked tenant modules share (clinical, finance): one endpoint behind
 * the module's permission, and a list's filters and pages. Every line here
 * fakes a backend rule (`STUB:`).
 */

type Context = {
    request: Request;
    query: URLSearchParams;
    id: string;
    caller: Caller;
};
type Answer = Response | object;
type Module = Permission extends `${infer Name}.${string}` ? Name : never;

/**
 * Makes the `on` that answers one endpoint for an admin with this module, or
 * with any one of several.
 */
export const tenantGroup =
    (base: string, module: Module | readonly Module[]) =>
    (
        method: "get" | "post" | "put" | "patch" | "delete",
        path: string,
        answer: (context: Context) => Answer | Promise<Answer>,
        action: "read" | "write" | "configure" = method === "get"
            ? "read"
            : "write",
    ) =>
        http[method](apiUrl(`${base}${path}`), async ({ request, params }) => {
            await mockLatency();
            const auth = mockCaller(request, "TENANT");
            if (auth.error) return auth.error;
            const refusals = [module]
                .flat()
                .map(name =>
                    requirePermission(
                        auth.caller,
                        `${name}.${action}` as Permission,
                    ),
                );
            if (refusals[0] && !refusals.includes(null)) return refusals[0];
            const body = await answer({
                request,
                query: new URL(request.url).searchParams,
                id: String(params.id),
                caller: auth.caller,
            });
            return body instanceof Response ? body : HttpResponse.json(body);
        });

export const notFound = () =>
    apiError(404, "NOT_FOUND", "This record does not exist."); // ASSUMED: error code
export const invalid = (message: string) =>
    apiError(400, "INVALID_INPUT", message); // ASSUMED: error code

export function pageOf<Row>(query: URLSearchParams, rows: Row[]): Page<Row> {
    const page = Math.max(0, Number(query.get("page")) || 0);
    const size = Math.max(1, Number(query.get("size")) || 20);
    return {
        items: rows.slice(page * size, page * size + size),
        page,
        size,
        totalItems: rows.length,
        totalPages: Math.ceil(rows.length / size),
    };
}

/** True when a filter is off, or names this value. */
export const fits = (
    query: URLSearchParams,
    name: string,
    value: string | null,
) => {
    const wanted = query.get(name);
    return !wanted || wanted === "ALL" || wanted === value;
};
export const found = (
    query: URLSearchParams,
    ...values: (string | null | undefined)[]
) => {
    const search = (query.get("search") ?? "").trim().toLowerCase();
    return values.some(value => (value ?? "").toLowerCase().includes(search));
};
export const inRange = (query: URLSearchParams, at: string | null) => {
    const [from, to] = [query.get("from"), query.get("to")];
    if (!from && !to) return true;
    const day = at ? toIsoDate(at) : "";
    return day !== "" && (!from || day >= from) && (!to || day <= to);
};
