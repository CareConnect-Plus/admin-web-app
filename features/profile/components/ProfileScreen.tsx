"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/patterns/page";
import { selectUser, setAvatarUrl } from "@/features/auth/reducer/authSlice";
import type { AdminUser } from "@/features/auth/types";
import { profileQueries } from "@/features/profile/api/profileQueries";
import { PasswordSection } from "@/features/profile/components/PasswordSection";
import {
    PersonalInfoSection,
    ReadOnlyInfoSection,
} from "@/features/profile/components/PersonalInfoSection";
import { SignInsSection } from "@/features/profile/components/SignInsSection";
import { TwoFactorSection } from "@/features/profile/components/TwoFactorSection";
import { useAppDispatch, useAppSelector } from "@/redux/hook";

/**
 * `/profile`: the signed in admin's own account (Figma tenant `4642:177006`,
 * platform `4642:155721`). The backend has the profile endpoints for the
 * platform portal only, so a tenant admin sees their details and nothing that
 * could not be saved. Once the tenant ones exist, both show `AccountSections`.
 */
export function ProfileScreen() {
    const user = useAppSelector(selectUser);
    if (!user) return null;
    const canChange = user.portal === "PLATFORM";

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="My Profile"
                description={
                    canChange
                        ? "Manage your personal details and account security."
                        : "Your personal details."
                }
            />
            <div className="[&>*+*]:border-border flex flex-col gap-5 [&>*+*]:border-t [&>*+*]:pt-5">
                {canChange ? (
                    <AccountSections user={user} />
                ) : (
                    <ReadOnlyInfoSection user={user} />
                )}
            </div>
        </div>
    );
}

function AccountSections({ user }: { user: AdminUser }) {
    const dispatch = useAppDispatch();
    const profile = useQuery(profileQueries.me());

    // The header's photo comes from Redux, so every read keeps it the same as
    // the page's, also when it was changed on another device.
    React.useEffect(() => {
        if (!profile.data) return;
        const avatarUrl = profile.data.avatarUrl ?? null;
        dispatch(setAvatarUrl({ userId: user.id, avatarUrl }));
    }, [profile.data, user.id, dispatch]);

    return (
        <>
            <PersonalInfoSection user={user} profile={profile.data} />
            <PasswordSection />
            <TwoFactorSection query={profile} />
            <SignInsSection />
        </>
    );
}
