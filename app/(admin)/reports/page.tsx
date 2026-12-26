import { redirect } from "next/navigation";

/** Reports opens on its first section, Satisfaction rating (spec 0014). */
export default function ReportsPage() {
    redirect("/reports/satisfaction");
}
