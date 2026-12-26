import { redirect } from "next/navigation";

/** Compliance opens on its first section, Consent audit log (spec 0013). */
export default function CompliancePage() {
    redirect("/compliance/consent");
}
