"use client";

import * as React from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Switch } from "@/components/ui/switch";
import { MailIcon } from "@/features/notification-templates/icons";
import {
    CardData,
    ProfileSection,
} from "@/features/profile/components/ProfileBits";
import { VerifyCodeDialog } from "@/features/profile/components/VerifyCodeDialog";
import { useEmailAuthController } from "@/features/profile/hooks/useEmailAuthController";
import type { MyProfile } from "@/features/profile/types";

/**
 * Email codes at sign in. The switch shows the server's setting, so it moves
 * only once a code is verified.
 */
export function TwoFactorSection({
    query,
}: {
    query: UseQueryResult<MyProfile>;
}) {
    const titleId = React.useId();

    return (
        <ProfileSection
            titleId={titleId}
            title="Two-Factor Authentication"
            description="Add an extra layer of security when signing in"
            className="[&>div:first-child]:gap-0.5"
        >
            <CardData query={query} label="your security settings">
                {profile => <EmailAuthentication profile={profile} />}
            </CardData>
        </ProfileSection>
    );
}

function EmailAuthentication({ profile }: { profile: MyProfile }) {
    const labelId = React.useId();
    const hintId = React.useId();
    const switchRef = React.useRef<HTMLButtonElement>(null);
    const { mfaEnabled, mfaCanBeTurnedOff } = profile;
    const change = useEmailAuthController(mfaEnabled);

    const control = (
        <Switch
            ref={switchRef}
            size="sm"
            aria-labelledby={labelId}
            aria-describedby={hintId}
            aria-busy={change.isBusy || undefined}
            readOnly={change.isBusy}
            checked={mfaEnabled}
            onCheckedChange={() => void change.start()}
        />
    );

    return (
        <>
            <div className="flex items-start gap-4 py-6 pr-6 pl-10">
                <MailIcon className="text-sidebar-icon size-6 shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm leading-[normal]">
                    <div className="flex items-start gap-2">
                        <p
                            id={labelId}
                            className="text-foreground min-w-0 flex-1 font-semibold"
                        >
                            Email authentication
                        </p>
                        {mfaEnabled && !mfaCanBeTurnedOff ? (
                            <DisabledReason reason="Two-factor authentication is required and cannot be turned off">
                                {control}
                            </DisabledReason>
                        ) : (
                            control
                        )}
                    </div>
                    <p id={hintId} className="text-muted-foreground">
                        Receive a secure 6-digit verification code directly to
                        your email address.
                    </p>
                </div>
            </div>
            {change.request && (
                <VerifyCodeDialog
                    {...change.request}
                    open={change.open}
                    onOpenChange={change.setOpen}
                    onChallenge={change.onChallenge}
                    onVerified={change.onVerified}
                    onEnd={change.onEnd}
                    returnFocusTo={switchRef}
                />
            )}
        </>
    );
}
