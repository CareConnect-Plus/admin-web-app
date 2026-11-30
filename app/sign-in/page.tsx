import type { Metadata } from "next";

import { AuthLayout } from "@/components/patterns/auth-layout";
import { SignInScreen } from "@/features/auth/components/SignInScreen";

export const metadata: Metadata = {
    title: "Sign in",
};

export default function SignInPage() {
    return (
        <AuthLayout variant="card">
            <SignInScreen />
        </AuthLayout>
    );
}
