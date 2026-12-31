"use client";

import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { ProfileSection } from "@/features/profile/components/ProfileBits";
import type { SignInRecord } from "@/features/profile/stubs/profile";
import { PcIcon } from "@/features/shell/icons";
import { formatDateTime } from "@/lib/format";

/** Where the admin is signed in, newest first. */
export function SignInsSection({
    email,
    signIns,
}: {
    email: string;
    signIns: readonly SignInRecord[];
}) {
    const titleId = React.useId();
    return (
        <ProfileSection
            titleId={titleId}
            title="Where you’re logged in"
            description={
                <>
                    We&rsquo;ll alert you via{" "}
                    <strong className="font-semibold">{email}</strong> if there
                    is any unusual activity on your account.
                </>
            }
            className="[&>div:first-child]:gap-0.5"
        >
            <ul className="divide-border flex flex-col divide-y px-6 py-1">
                {signIns.map(signIn => (
                    <li
                        key={signIn.id}
                        className="flex items-start gap-4 py-5 pl-4 first:pt-5.75 last:pb-5.75"
                    >
                        <PcIcon className="text-sidebar-icon size-6 shrink-0" />
                        <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm leading-[normal]">
                            <p className="text-foreground flex flex-wrap items-center gap-2 font-semibold">
                                {signIn.device}
                                {signIn.current && (
                                    <Badge tone="success" dot>
                                        Active now
                                    </Badge>
                                )}
                            </p>
                            <p className="text-muted-foreground">
                                {signIn.location} •{" "}
                                <time dateTime={signIn.at}>
                                    {formatDateTime(signIn.at)}
                                </time>
                            </p>
                        </div>
                    </li>
                ))}
            </ul>
        </ProfileSection>
    );
}
