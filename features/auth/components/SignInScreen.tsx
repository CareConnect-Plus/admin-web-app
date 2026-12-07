"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MailIcon } from "lucide-react";

import { AuthLayout } from "@/components/patterns/auth-layout";
import { BrandLogo } from "@/components/patterns/brand-logo";
import { sentTo } from "@/features/auth/challenge";
import { CredentialsForm } from "@/features/auth/components/CredentialsForm";
import { PortalSwitch } from "@/features/auth/components/PortalSwitch";
import { TotpForm } from "@/features/auth/components/TotpForm";
import type { Challenge } from "@/features/auth/types";
import {
    selectIsAuthenticated,
    selectPermissions,
    selectPortal,
} from "@/features/auth/reducer/authSlice";
import { resolvePostSignInPath } from "@/features/permissions/routes";
import type { Portal } from "@/lib/api/types";
import { useAppSelector } from "@/redux/hook";

type SignInScreenProps = {
    /** The portal this route signs in to: `/sign-in` or `/platform/sign-in`. */
    portal: Portal;
};

/**
 * The whole sign in flow on one route, for one portal (spec 0002). The step,
 * the email and the challenge live here, not in the URL, so no personal data
 * reaches the address bar and a refresh falls back to the credentials step.
 * It also picks the layout: the portal's own for the credentials step (split
 * for organisations, card for the platform), plain for the code step.
 *
 * This is the only place that navigates away from a sign in route: once the
 * admin is signed in (on arrival, or after a correct code) it goes to a safe
 * `next`, else home. Reads search params, so the page wraps it in `<Suspense>`.
 */
export function SignInScreen({ portal }: SignInScreenProps) {
    const router = useRouter();
    const next = useSearchParams().get("next");
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const permissions = useAppSelector(selectPermissions);
    const signedInPortal = useAppSelector(selectPortal);
    const [email, setEmail] = React.useState("");
    const [rememberDevice, setRememberDevice] = React.useState(false);
    const [challenge, setChallenge] = React.useState<Challenge | null>(null);
    // The alert the credentials step opens with after the code step ended.
    const [returnAlert, setReturnAlert] = React.useState<string | null>(null);
    // Bumped on every return, so the credentials form mounts afresh.
    const [visit, setVisit] = React.useState(0);
    // The challenge answers still apply to; null on the credentials step.
    const currentChallengeId = React.useRef<string | null>(null);

    React.useEffect(() => {
        if (isAuthenticated && signedInPortal) {
            router.replace(
                resolvePostSignInPath(next, permissions, signedInPortal),
            );
        }
    }, [isAuthenticated, next, permissions, signedInPortal, router]);

    const isCurrent = React.useCallback(
        (challengeId: string) => currentChallengeId.current === challengeId,
        [],
    );

    const handleChallenge = React.useCallback(
        (
            acceptedEmail: string,
            remember: boolean,
            nextChallenge: Challenge,
        ) => {
            currentChallengeId.current = nextChallenge.challengeId;
            setEmail(acceptedEmail);
            setRememberDevice(remember);
            setReturnAlert(null);
            setChallenge(nextChallenge);
        },
        [],
    );

    const handleChallengeChange = React.useCallback(
        (nextChallenge: Challenge) => {
            currentChallengeId.current = nextChallenge.challengeId;
            setChallenge(nextChallenge);
        },
        [],
    );

    const handleBack = React.useCallback((message: string | null) => {
        currentChallengeId.current = null;
        setReturnAlert(message);
        setChallenge(null);
        setVisit(count => count + 1);
    }, []);

    if (isAuthenticated) return null;

    if (challenge) {
        return (
            <AuthLayout variant="plain">
                <div className="flex flex-col items-center gap-8">
                    <header className="flex flex-col items-center gap-6 text-center">
                        <span
                            aria-hidden="true"
                            className="bg-card border-border text-foreground flex size-14 items-center justify-center rounded-xl border shadow-xs"
                        >
                            <MailIcon className="size-7" strokeWidth={1.75} />
                        </span>
                        <div className="flex flex-col gap-3">
                            <h1 className="text-foreground text-metric font-bold tracking-tight">
                                Check your email
                            </h1>
                            <p className="text-foreground text-base break-words">
                                Code sent to {sentTo(challenge)}
                            </p>
                        </div>
                    </header>
                    <TotpForm
                        email={email}
                        challenge={challenge}
                        isCurrent={isCurrent}
                        onChallengeChange={handleChallengeChange}
                        onBack={handleBack}
                    />
                </div>
            </AuthLayout>
        );
    }

    return (
        <AuthLayout variant={portal === "PLATFORM" ? "card" : "split"}>
            <div className="flex flex-col items-center gap-8">
                <header className="flex flex-col items-center gap-6 text-center">
                    <BrandLogo size={portal === "PLATFORM" ? "lg" : "md"} />
                    <div className="flex flex-col gap-3">
                        <h1 className="text-foreground text-metric font-semibold tracking-tight">
                            Welcome back
                        </h1>
                        <p className="text-muted-foreground text-base">
                            Welcome back! Please enter your details.
                        </p>
                    </div>
                </header>
                <CredentialsForm
                    key={visit}
                    portal={portal}
                    initialEmail={email}
                    initialRememberDevice={rememberDevice}
                    initialError={returnAlert}
                    onChallenge={handleChallenge}
                />
                <PortalSwitch portal={portal} next={next} />
            </div>
        </AuthLayout>
    );
}
