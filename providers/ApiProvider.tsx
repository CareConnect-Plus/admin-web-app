"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { SettingsIcon } from "lucide-react";

import {
    FullPageLoader,
    FullPagePanel,
} from "@/components/patterns/full-page-loader";
import { ErrorState, StatePanel } from "@/components/patterns/states";
import { authApi } from "@/features/auth/api/authApi";
import { authKeys } from "@/features/auth/api/authQueries";
import {
    login,
    selectIsAuthenticated,
    selectPortal,
} from "@/features/auth/reducer/authSlice";
import { toAdminUser } from "@/features/auth/toAdminUser";
import {
    anyGroupMocked,
    loadConfig,
    mockGroupsMessage,
    readEnv,
} from "@/lib/api/config";
import {
    isRetryable,
    toApiClientError,
    type ApiClientError,
} from "@/lib/api/errors";
import {
    clearSession,
    getRefreshToken,
    hasStoredSession,
    setSession,
} from "@/lib/api/session";
import { registerSessionEnd } from "@/lib/api/sessionEnd";
import type { AppDispatch } from "@/redux/store";
import { useAppDispatch, useAppSelector } from "@/redux/hook";

/*
 * Wraps the app below the Redux and Query providers (spec 0006 AC-6, AC-7,
 * AC-16, AC-17): checks the configuration, starts the mock worker when any
 * group is mocked, then restores a stored session, all behind one full page
 * loader. The worker start and the restore each run through one module level
 * promise, so React Strict Mode's double effects never start the worker twice
 * or spend a refresh token twice.
 */

let workerStart: Promise<void> | null = null;

/** Starts MSW once. Never loads it in production or when every group is real. */
export function startMockWorker(): Promise<void> {
    if (!workerStart) {
        workerStart = (async () => {
            // Inlined literals, so a production build drops the import below.
            if (
                process.env.NEXT_PUBLIC_APP_ENV === "production" ||
                process.env.NEXT_PUBLIC_API_REAL === "all"
            ) {
                return;
            }
            if (!anyGroupMocked()) return;
            const { worker } = await import("@/mocks/browser");
            // Quiet: MSW's request log would print tokens to the console.
            await worker.start({ onUnhandledFrame: "bypass", quiet: true });
            console.info(mockGroupsMessage());
        })();
        workerStart.catch(() => {
            workerStart = null;
        });
    }
    return workerStart;
}

type RestoreOutcome =
    | { kind: "restored" }
    | { kind: "signed-out" }
    | { kind: "failed"; error: ApiClientError };

let restoring: Promise<RestoreOutcome> | null = null;

/**
 * Refreshes the stored session, fetches `/auth/me` and signs the admin in. A
 * network, timeout or 5xx failure keeps the refresh token so Retry can try
 * again; any other failure (a 401) clears it, and the guard sends the admin
 * to sign in with no toast.
 */
export function restoreSession(
    queryClient: QueryClient,
    dispatch: AppDispatch,
): Promise<RestoreOutcome> {
    if (!restoring) {
        restoring = (async (): Promise<RestoreOutcome> => {
            const refreshToken = getRefreshToken();
            if (!refreshToken) return { kind: "signed-out" };
            try {
                setSession(await authApi.refresh({ refreshToken }));
                const me = await authApi.me(undefined, { skipRefresh: true });
                queryClient.setQueryData(authKeys.me(), me);
                dispatch(login(toAdminUser(me)));
                return { kind: "restored" };
            } catch (caught) {
                const error = toApiClientError(caught);
                if (isRetryable(error)) return { kind: "failed", error };
                clearSession();
                return { kind: "signed-out" };
            }
        })();
    }
    return restoring;
}

/** Test only: forgets the module level promises. */
export function resetApiProviderForTests(): void {
    workerStart = null;
    restoring = null;
}

function ConfigError({ problems }: { problems: string[] }) {
    return (
        <FullPagePanel>
            <StatePanel
                tone="danger"
                icon={SettingsIcon}
                title="The app is not configured correctly"
                text={
                    <span className="flex flex-col gap-2 text-left">
                        {problems.map(problem => (
                            <span key={problem}>{problem}</span>
                        ))}
                        <span>
                            Fix the environment, then restart the dev server or
                            rebuild.
                        </span>
                    </span>
                }
            />
        </FullPagePanel>
    );
}

type GateState = "starting" | "ready" | "failed";

/** Shows the loader until the mock worker is ready, before any query runs. */
function MockGate({ children }: { children: React.ReactNode }) {
    const [state, setState] = React.useState<GateState>(() =>
        anyGroupMocked() ? "starting" : "ready",
    );

    React.useEffect(() => {
        if (state !== "starting") return;
        let live = true;
        startMockWorker().then(
            () => live && setState("ready"),
            () => live && setState("failed"),
        );
        return () => {
            live = false;
        };
    }, [state]);

    if (state === "failed") {
        return (
            <FullPagePanel>
                <ErrorState
                    title="Mock mode could not start"
                    text="The mock service worker needs https or localhost. Check the address, then try again."
                    onRetry={() => setState("starting")}
                />
            </FullPagePanel>
        );
    }
    if (state === "starting") return <FullPageLoader />;
    return children;
}

type RestoreState =
    | { kind: "checking" }
    | { kind: "ready" }
    | { kind: "failed"; error: ApiClientError };

/**
 * What to render after the check: the app, unless a stored session failed to
 * restore for a reason Retry can fix. With no usable stored session the guard
 * behaves as before; one past its expiry is dropped.
 */
async function decideRestore(
    isAuthenticated: boolean,
    queryClient: QueryClient,
    dispatch: AppDispatch,
): Promise<RestoreState> {
    if (isAuthenticated) return { kind: "ready" };
    if (!hasStoredSession()) {
        if (getRefreshToken()) clearSession();
        return { kind: "ready" };
    }
    const outcome = await restoreSession(queryClient, dispatch);
    return outcome.kind === "failed"
        ? { kind: "failed", error: outcome.error }
        : { kind: "ready" };
}

/** Restores a stored session on page load before the guard decides. */
function SessionRestore({ children }: { children: React.ReactNode }) {
    const queryClient = useQueryClient();
    const dispatch = useAppDispatch();
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const [state, setState] = React.useState<RestoreState>({
        kind: "checking",
    });

    // Read once per check: the restore itself signs the admin in.
    const isAuthenticatedRef = React.useRef(isAuthenticated);
    React.useEffect(() => {
        isAuthenticatedRef.current = isAuthenticated;
    }, [isAuthenticated]);

    React.useEffect(() => {
        if (state.kind !== "checking") return;
        let live = true;
        decideRestore(isAuthenticatedRef.current, queryClient, dispatch).then(
            next => {
                if (live) setState(next);
            },
        );
        return () => {
            live = false;
        };
    }, [state, queryClient, dispatch]);

    if (state.kind === "failed") {
        return (
            <FullPagePanel>
                <ErrorState
                    title="We couldn't restore your session"
                    text={state.error.message}
                    onRetry={() => {
                        restoring = null;
                        setState({ kind: "checking" });
                    }}
                />
            </FullPagePanel>
        );
    }
    if (state.kind === "checking") return <FullPageLoader />;
    return children;
}

/** Gives `endSession` the router, the query client, dispatch and the portal. */
function SessionEndBridge() {
    const router = useRouter();
    const queryClient = useQueryClient();
    const dispatch = useAppDispatch();
    // Read when the session ends, before `logout` clears it (spec 0002 AC-16).
    const portal = useAppSelector(selectPortal);
    const portalRef = React.useRef(portal);
    React.useEffect(() => {
        portalRef.current = portal;
    }, [portal]);

    React.useEffect(
        () =>
            registerSessionEnd({
                replace: href => router.replace(href),
                queryClient,
                dispatch,
                getPortal: () => portalRef.current,
            }),
        [router, queryClient, dispatch],
    );
    return null;
}

export function ApiProvider({ children }: { children: React.ReactNode }) {
    const [config] = React.useState(() => loadConfig(readEnv()));

    if (!config.ok) return <ConfigError problems={config.problems} />;

    return (
        <>
            <SessionEndBridge />
            <MockGate>
                <SessionRestore>{children}</SessionRestore>
            </MockGate>
        </>
    );
}
