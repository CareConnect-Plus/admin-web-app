import type { Metadata } from "next";

import { PageHeader } from "@/components/patterns/page";

export const metadata: Metadata = {
    title: "KYC queue",
};

/**
 * Placeholder that proves the route guard. Feature 7 replaces the body. The
 * app shell owns `<main>` and its padding (spec 0004), so this renders only
 * the page content.
 */
export default function KycPage() {
    return <PageHeader title="KYC queue" />;
}
