import { redirect } from "next/navigation";

/** Communication opens on its first section, Safeguarding logs (spec 0015). */
export default function CommunicationPage() {
    redirect("/communication/safeguarding");
}
