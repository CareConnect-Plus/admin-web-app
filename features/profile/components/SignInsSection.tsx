"use client";

import * as React from "react";

import { useQuery } from "@tanstack/react-query";

import { Badge } from "@/components/ui/badge";
import { profileQueries } from "@/features/profile/api/profileQueries";
import {
    CardData,
    ProfileSection,
} from "@/features/profile/components/ProfileBits";
import type { MyLogin } from "@/features/profile/types";
import { ThisDeviceBadge } from "@/features/sessions/components/SessionBits";
import { PcIcon } from "@/features/shell/icons";
import { formatDateTime } from "@/lib/format";

/** Where the admin is signed in, or was: this device first, then the newest. */
export function SignInsSection() {
    const titleId = React.useId();
    const logins = useQuery(profileQueries.logins());
    return (
        <ProfileSection
            titleId={titleId}
            title="Where you’re logged in"
            description="Devices that have signed in to your account recently."
            className="[&>div:first-child]:gap-0.5"
        >
            <CardData query={logins} label="your logins">
                {rows =>
                    rows.length > 0 ? (
                        <ul className="divide-border flex flex-col divide-y px-6 py-1">
                            {rows.map((login, index) => (
                                <LoginRow
                                    key={login.sessionId ?? index}
                                    login={login}
                                />
                            ))}
                        </ul>
                    ) : (
                        <p className="text-muted-foreground p-6 text-sm">
                            No logins to show yet.
                        </p>
                    )
                }
            </CardData>
        </ProfileSection>
    );
}

function LoginRow({ login }: { login: MyLogin }) {
    return (
        <li className="flex items-start gap-4 py-5 pl-4 first:pt-5.75 last:pb-5.75">
            <PcIcon className="text-sidebar-icon size-6 shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm leading-[normal]">
                <p className="text-foreground flex flex-wrap items-center gap-2 font-semibold">
                    {login.device?.trim() || "Unknown device"}
                    {login.current && <ThisDeviceBadge />}
                    {login.active && (
                        <Badge tone="success" dot>
                            Active now
                        </Badge>
                    )}
                </p>
                <p className="text-muted-foreground">
                    {login.ipAddress?.trim() || "IP address not recorded"}
                    {" • "}
                    {login.signedInAt ? (
                        <time dateTime={login.signedInAt}>
                            {formatDateTime(login.signedInAt)}
                        </time>
                    ) : (
                        "Sign in time not recorded"
                    )}
                </p>
            </div>
        </li>
    );
}
