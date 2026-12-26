import type { Metadata } from "next";

import { MessagesScreen } from "@/features/communication/components/messages/MessagesScreen";

export const metadata: Metadata = {
    title: "Internal messaging",
};

/** Private conversations with carers, patients and supervisors (spec 0015). */
export default function MessagesPage() {
    return <MessagesScreen />;
}
