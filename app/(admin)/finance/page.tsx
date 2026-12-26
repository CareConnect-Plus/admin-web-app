import { redirect } from "next/navigation";

/** Finance opens on its first section, Earnings settlement (spec 0010). */
export default function FinancePage() {
    redirect("/finance/settlements");
}
