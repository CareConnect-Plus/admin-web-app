"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SmartphoneIcon } from "lucide-react";

import { BrandLogo } from "@/components/patterns/brand-logo";
import { CredentialsForm } from "@/features/auth/components/CredentialsForm";
import { TotpForm } from "@/features/auth/components/TotpForm";
import type { Challenge } from "@/features/auth/types";
import {
    selectIsAuthenticated,
    selectPermissions,
    selectPortal,
} from "@/features/auth/reducer/authSlice";
import { resolvePostSignInPath } from "@/features/permissions/routes";
import { useAppSelector } from "@/redux/hook";

type Step = "credentials" | "totp";

/**
 * The whole sign in flow on one route. The step and the email live here, not
 * in the URL, so no personal data reaches the address bar and a refresh falls
 * back to the credentials step.
 *
 * This is the only place that navigates away from `/sign-in`: once the admin
 * is signed in (on arrival, or after a correct code) it goes to a safe `next`,
 * else home. Reads search params, so the page wraps it in `<Suspense>`.
 */
export function SignInScreen() {
    const router = useRouter();
    const next = useSearchParams().get("next");
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const permissions = useAppSelector(selectPermissions);
    const portal = useAppSelector(selectPortal);
    const [step, setStep] = React.useState<Step>("credentials");
    const [email, setEmail] = React.useState("");
    const [challenge, setChallenge] = React.useState<Challenge | null>(null);

    React.useEffect(() => {
        if (isAuthenticated && portal) {
            router.replace(resolvePostSignInPath(next, permissions, portal));
        }
    }, [isAuthenticated, next, permissions, portal, router]);

    const handleCredentials = React.useCallback(
        (acceptedEmail: string, nextChallenge: Challenge) => {
            setEmail(acceptedEmail);
            setChallenge(nextChallenge);
            setStep("totp");
        },
        [],
    );

    if (isAuthenticated) return null;

    return (
        <div className="flex flex-col items-center gap-8">
            {step === "credentials" || !challenge ? (
                <>
                    <header className="flex flex-col items-center gap-6 text-center">
                        <BrandLogo size="lg" />
                        <div className="flex flex-col gap-3">
                            <h1 className="text-foreground text-metric font-semibold tracking-tight">
                                Welcome back
                            </h1>
                            <p className="text-muted-foreground text-base">
                                Sign in with your admin email and password.
                            </p>
                        </div>
                    </header>
                    <CredentialsForm
                        initialEmail={email}
                        onSuccess={handleCredentials}
                    />
                </>
            ) : (
                <>
                    <header className="flex flex-col items-center gap-6 text-center">
                        <span
                            aria-hidden="true"
                            className="bg-card border-border text-foreground flex size-14 items-center justify-center rounded-xl border shadow-xs"
                        >
                            <SmartphoneIcon
                                className="size-7"
                                strokeWidth={1.75}
                            />
                        </span>
                        <div className="flex flex-col gap-3">
                            <h1 className="text-foreground text-metric font-semibold tracking-tight">
                                Enter your authentication code
                            </h1>
                            <p className="text-muted-foreground text-base text-pretty">
                                Open your authenticator app and enter the 6
                                digit code for{" "}
                                <span className="text-foreground font-medium break-words">
                                    {email}
                                </span>
                                .
                            </p>
                        </div>
                    </header>
                    <TotpForm
                        email={email}
                        challengeId={challenge.challengeId}
                        onUseDifferentAccount={() => setStep("credentials")}
                    />
                </>
            )}
        </div>
    );
}
