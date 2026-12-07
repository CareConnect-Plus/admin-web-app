import { HttpResponse } from "msw/http";
import { delay } from "msw/utils/delay";

import { apiConfig } from "@/lib/api/config";
import type { ApiError } from "@/lib/api/types";

/** Waits `NEXT_PUBLIC_MOCK_LATENCY_MS` (default 300) before a mock answers. */
export async function mockLatency(): Promise<void> {
    if (apiConfig.mockLatencyMs > 0) await delay(apiConfig.mockLatencyMs);
}

/** An `ApiError` body with its status, the shape every endpoint fails with. */
export function apiError(
    status: number,
    error: string,
    message: string,
    details?: Record<string, unknown>,
) {
    const body: ApiError = details
        ? { error, message, details }
        : { error, message };
    return HttpResponse.json(body, { status });
}

/** The bearer token on a mock request, or null. */
export function bearerToken(request: Request): string | null {
    const header = request.headers.get("Authorization") ?? "";
    return header.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
}

export async function readJson<T>(request: Request): Promise<Partial<T>> {
    try {
        const body: unknown = await request.json();
        return typeof body === "object" && body !== null
            ? (body as Partial<T>)
            : {};
    } catch {
        return {};
    }
}
