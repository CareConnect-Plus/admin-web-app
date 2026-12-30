import { Badge } from "@/components/ui/badge";
import { ANNOUNCEMENT_STATUS } from "@/features/announcements/labels";
import type { AnnouncementStatus } from "@/features/announcements/types";

export function AnnouncementBadge({ status }: { status: AnnouncementStatus }) {
    const { label, tone } = ANNOUNCEMENT_STATUS[status];
    return (
        <Badge tone={tone} dot className="font-semibold">
            {label}
        </Badge>
    );
}

/** A dash for a value a draft does not have yet, or the backend left out. */
export const missing = (
    <>
        <span aria-hidden="true">–</span>
        <span className="sr-only">Not available</span>
    </>
);
