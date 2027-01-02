import { http, HttpResponse } from "msw";

import { server } from "@/mocks/node";

type Method = "get" | "post" | "put" | "patch" | "delete";

/**
 * Watches and breaks one module's mocked calls, such as "/finance". `portal` is
 * "sys" for a platform module.
 */
export function moduleApi(module: string, portal: "tenant" | "sys" = "tenant") {
    const url = (path: string) => `*/api/v1/admin/${portal}${module}${path}`;
    /** A live list, so a test can read it after each step. */
    const record = (
        want: (method: string) => boolean,
        text: (method: string, path: string, search: string) => string,
    ) => {
        const lines: string[] = [];
        server.events.on("request:start", ({ request }) => {
            const { pathname, search } = new URL(request.url);
            const path = pathname.split(`/${portal}${module}`)[1];
            if (path !== undefined && want(request.method))
                lines.push(text(request.method, path, search));
        });
        return lines;
    };
    return {
        /** Every save the screen sends, as "POST /incidents/…/sign-off". */
        recordSaves: () =>
            record(
                method => method !== "GET",
                (method, path) => `${method} ${path}`,
            ),
        /** Every list or record the screen reads, as its path and query. */
        recordReads: () =>
            record(
                method => method === "GET",
                (_method, path, search) => path + search,
            ),
        /** Makes one endpoint answer with this failure from now on. */
        failWith: (
            method: Method,
            path: string,
            status: number,
            error = "OOPS",
            message = "Server words",
        ) =>
            server.use(
                http[method](url(path), () =>
                    HttpResponse.json({ error, message }, { status }),
                ),
            ),
        /** The server may have saved, but its answer never arrives. */
        loseAnswer: (method: Method, path: string) =>
            server.use(http[method](url(path), () => HttpResponse.error())),
    };
}
