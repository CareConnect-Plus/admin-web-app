"use client";

import { PageHeader } from "@/components/patterns/page";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { PasswordSection } from "@/features/profile/components/PasswordSection";
import { PersonalInfoSection } from "@/features/profile/components/PersonalInfoSection";
import { SignInsSection } from "@/features/profile/components/SignInsSection";
import { TwoFactorSection } from "@/features/profile/components/TwoFactorSection";
import { PROFILE_SETTINGS_STUB } from "@/features/profile/stubs/profile";
import { useAppSelector } from "@/redux/hook";

/**
 * `/profile`: the signed in admin's own account, the same on both portals
 * (Figma tenant `4642:177006`, platform `4642:155721`).
 */
export function ProfileScreen() {
    const user = useAppSelector(selectUser);
    if (!user) return null;

    const email = user.email.trim();
    // STUB: becomes the profile query.
    const { photoUrl, emailAuthentication, signIns } = PROFILE_SETTINGS_STUB;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="My Profile"
                description="Manage your personal details and account security."
            />
            <div className="[&>*+*]:border-border flex flex-col gap-5 [&>*+*]:border-t [&>*+*]:pt-5">
                <PersonalInfoSection user={user} initialPhotoUrl={photoUrl} />
                <PasswordSection />
                <TwoFactorSection
                    email={email}
                    initialEnabled={emailAuthentication}
                />
                <SignInsSection email={email} signIns={signIns} />
            </div>
        </div>
    );
}
