import { ComingSoonPage } from "@/features/shell/components/ComingSoonPage";

// Placeholder until this section's feature lands (spec 0004 AC-18).
export default function Page() {
    // Not in the platform sidebar, so it names itself.
    return (
        <ComingSoonPage
            href="/settings/notifications"
            title="Notification Settings"
        />
    );
}
