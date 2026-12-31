"use client";

import * as React from "react";

import { Switch } from "@/components/ui/switch";
import { MailIcon } from "@/features/notification-templates/icons";
import { ProfileSection } from "@/features/profile/components/ProfileBits";
import { VerifyCodeDialog } from "@/features/profile/components/VerifyCodeDialog";
import { notify } from "@/lib/notify";

/** Email codes at sign in. The switch moves only once a code is verified. */
export function TwoFactorSection({
    email,
    initialEnabled,
}: {
    email: string;
    initialEnabled: boolean;
}) {
    const titleId = React.useId();
    const labelId = React.useId();
    const hintId = React.useId();
    const switchRef = React.useRef<HTMLButtonElement>(null);
    const [enabled, setEnabled] = React.useState(initialEnabled);
    const [verifying, setVerifying] = React.useState(false);

    const applyChange = () => {
        setEnabled(!enabled); // STUB: becomes the server's answer.
        setVerifying(false);
        notify.success(
            enabled
                ? "Email authentication turned off"
                : "Email authentication turned on",
        );
    };

    return (
        <ProfileSection
            titleId={titleId}
            title="Two-Factor Authentication"
            description="Add an extra layer of security when signing in"
            className="[&>div:first-child]:gap-0.5"
        >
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
                        <Switch
                            ref={switchRef}
                            size="sm"
                            aria-labelledby={labelId}
                            aria-describedby={hintId}
                            checked={enabled}
                            onCheckedChange={() => setVerifying(true)}
                        />
                    </div>
                    <p id={hintId} className="text-muted-foreground">
                        Receive a secure 6-digit verification code directly to
                        your email address.
                    </p>
                </div>
            </div>
            <VerifyCodeDialog
                open={verifying}
                onOpenChange={setVerifying}
                email={email}
                onVerified={applyChange}
                returnFocusTo={switchRef}
            />
        </ProfileSection>
    );
}
