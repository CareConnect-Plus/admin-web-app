import { redirect } from "next/navigation";

/** Clinical Management opens on its first section, Incident logs (spec 0011). */
export default function ClinicalPage() {
    redirect("/clinical/incidents");
}
