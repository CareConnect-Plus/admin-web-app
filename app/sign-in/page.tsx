import { Suspense } from "react";
import type { Metadata } from "next";

import { AuthLayout } from "@/components/patterns/auth-layout";
import { SignInScreen } from "@/features/auth/components/SignInScreen";

export const metadata: Metadata = {
    title: "Sign in",
};

export default function SignInPage() {
    return (
        <AuthLayout variant="card">
            {/* SignInScreen reads `next` with useSearchParams. */}
            <Suspense>
                <SignInScreen />
            </Suspense>
        </AuthLayout>
    );
}
