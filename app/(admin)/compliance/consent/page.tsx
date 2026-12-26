import type { Metadata } from "next";

import { ConsentAuditScreen } from "@/features/compliance/components/consent/ConsentAuditScreen";

export const metadata: Metadata = {
    title: "Consent audit log",
};

/** The NDPR consent audit trail (spec 0013). */
export default function ConsentAuditPage() {
    return <ConsentAuditScreen />;
}
