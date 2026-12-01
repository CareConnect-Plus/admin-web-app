import type { Metadata } from "next";

import { NotFoundScreen } from "@/features/shell/components/NotFoundScreen";

export const metadata: Metadata = {
    title: "Page not found | CareConnect Admin",
};

/** Any URL with no page file lands here, outside the guard and the shell. */
export default function NotFound() {
    return <NotFoundScreen />;
}
