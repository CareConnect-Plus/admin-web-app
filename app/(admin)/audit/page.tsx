import type { Metadata } from "next";

import { AuditLogScreen } from "@/features/audit/components/AuditLogScreen";

export const metadata: Metadata = {
    title: "Audit Logs",
};

/** Platform Audit Log, on the platform portal (spec 0020). */
export default function AuditLogPage() {
    return <AuditLogScreen />;
}
