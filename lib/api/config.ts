import { API_GROUP_NAMES, isApiGroup, type ApiGroup } from "@/lib/api/groups";

/*
 * The API configuration (spec 0006 AC-16). `loadConfig` is pure: it takes a
 * plain object, so tests never touch the real environment, and it never
 * throws, so `next build` never fails on it. `ApiProvider` shows the problems
 * as a full page error instead of the app.
 */

export const APP_ENVS = ["development", "staging", "production"] as const;
export type AppEnv = (typeof APP_ENVS)[number];

export const DEFAULT_MOCK_LATENCY_MS = 300;

export type ApiEnv = {
    NEXT_PUBLIC_API_BASE_URL?: string;
    NEXT_PUBLIC_API_REAL?: string;
    NEXT_PUBLIC_APP_ENV?: string;
    NEXT_PUBLIC_MOCK_LATENCY_MS?: string;
};

export type ApiConfig = {
    /** The backend origin plus its context path, with no trailing slash. */
    baseUrl: string;
    /** The groups that go to the real backend. Every other group is mocked. */
    realGroups: ApiGroup[];
    mockLatencyMs: number;
    appEnv: AppEnv;
};

export type ConfigResult =
    { ok: true; config: ApiConfig } | { ok: false; problems: string[] };

/**
 * Reads the four variables. Each one is a literal `process.env.NEXT_PUBLIC_*`
 * so Next.js inlines it into the browser bundle.
 */
export function readEnv(): ApiEnv {
    return {
        NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
        NEXT_PUBLIC_API_REAL: process.env.NEXT_PUBLIC_API_REAL,
        NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
        NEXT_PUBLIC_MOCK_LATENCY_MS: process.env.NEXT_PUBLIC_MOCK_LATENCY_MS,
    };
}

function isAppEnv(value: string): value is AppEnv {
    return (APP_ENVS as readonly string[]).includes(value);
}

export function loadConfig(env: ApiEnv): ConfigResult {
    const problems: string[] = [];

    const baseUrl = (env.NEXT_PUBLIC_API_BASE_URL ?? "")
        .trim()
        .replace(/\/+$/, "");
    if (!baseUrl) {
        problems.push("NEXT_PUBLIC_API_BASE_URL is not set.");
    }

    const appEnvRaw = (env.NEXT_PUBLIC_APP_ENV ?? "").trim() || "development";
    if (!isAppEnv(appEnvRaw)) {
        problems.push(
            `NEXT_PUBLIC_APP_ENV is "${appEnvRaw}". Use development, staging, or production.`,
        );
    }
    const appEnv: AppEnv = isAppEnv(appEnvRaw) ? appEnvRaw : "development";

    const realRaw = (env.NEXT_PUBLIC_API_REAL ?? "").trim();
    const allReal = realRaw === "all";
    const names = allReal
        ? []
        : realRaw
              .split(",")
              .map(name => name.trim())
              .filter(Boolean);
    const unknown = names.filter(name => !isApiGroup(name));
    if (unknown.length > 0) {
        problems.push(
            `NEXT_PUBLIC_API_REAL names unknown groups: ${unknown.join(", ")}. Known groups: ${API_GROUP_NAMES.join(", ")}.`,
        );
    }
    const realGroups: ApiGroup[] = allReal
        ? [...API_GROUP_NAMES]
        : API_GROUP_NAMES.filter(group => names.includes(group));

    const authReal = realGroups.includes("auth");
    const realWithoutAuth = realGroups.filter(group => group !== "auth");
    if (!authReal && realWithoutAuth.length > 0) {
        problems.push(
            `NEXT_PUBLIC_API_REAL makes ${realWithoutAuth.join(", ")} real while auth is mocked. A real group needs a real sign in, so add auth.`,
        );
    }

    if (appEnv === "production" && !allReal) {
        problems.push(
            'NEXT_PUBLIC_APP_ENV is production, so NEXT_PUBLIC_API_REAL must be "all". Production never uses mocks.',
        );
    }

    const latency = Number.parseInt(
        (env.NEXT_PUBLIC_MOCK_LATENCY_MS ?? "").trim(),
        10,
    );
    const mockLatencyMs =
        Number.isFinite(latency) && latency >= 0
            ? latency
            : DEFAULT_MOCK_LATENCY_MS;

    if (problems.length > 0) return { ok: false, problems };
    return { ok: true, config: { baseUrl, realGroups, mockLatencyMs, appEnv } };
}

export const apiConfigResult = loadConfig(readEnv());

/**
 * The configuration the client and the mocks run with. When the environment
 * is invalid, `ApiProvider` shows the error page and never renders the app, so
 * this fallback only keeps module loading from throwing.
 */
export const apiConfig: ApiConfig = apiConfigResult.ok
    ? apiConfigResult.config
    : {
          baseUrl: "",
          realGroups: [],
          mockLatencyMs: DEFAULT_MOCK_LATENCY_MS,
          appEnv: "development",
      };

export function isGroupMocked(
    group: ApiGroup,
    config: ApiConfig = apiConfig,
): boolean {
    return !config.realGroups.includes(group);
}

export function anyGroupMocked(config: ApiConfig = apiConfig): boolean {
    return API_GROUP_NAMES.some(group => isGroupMocked(group, config));
}

/**
 * The line the browser logs once the mock worker is ready (spec 0006 AC-24),
 * e.g. `MSW is answering: roles. Real: auth.` Names groups only, never a token.
 */
export function mockGroupsMessage(config: ApiConfig = apiConfig): string {
    const mocked = API_GROUP_NAMES.filter(group =>
        isGroupMocked(group, config),
    );
    const real = API_GROUP_NAMES.filter(group => !isGroupMocked(group, config));
    const list = (groups: ApiGroup[]) =>
        groups.length > 0 ? groups.join(", ") : "none";
    return `MSW is answering: ${list(mocked)}. Real: ${list(real)}.`;
}
