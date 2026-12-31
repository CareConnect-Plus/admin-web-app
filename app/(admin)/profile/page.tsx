import type { Metadata } from "next";

import { ProfileScreen } from "@/features/profile/components/ProfileScreen";

export const metadata: Metadata = { title: "My Profile" };

/** The signed in admin's own profile (spec 0033). */
export default function ProfilePage() {
    return <ProfileScreen />;
}
