import { Suspense } from "react";
import type { Metadata } from "next";

import { SignInScreen } from "@/features/auth/components/SignInScreen";

export const metadata: Metadata = {
    title: "Sign in",
};

/** Organisation (Tenant) admin sign in (spec 0002 AC-1). */
export default function SignInPage() {
    return (
        // SignInScreen reads `next` with useSearchParams, and owns the layout.
        <Suspense>
            <SignInScreen portal="TENANT" />
        </Suspense>
    );
}
