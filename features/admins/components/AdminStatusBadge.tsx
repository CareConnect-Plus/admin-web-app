import { Badge } from "@/components/ui/badge";
import { ADMIN_STATUS } from "@/features/admins/adminStatus";
import type { PlatformAdminStatus } from "@/features/admins/types";

export function AdminStatusBadge({ status }: { status: PlatformAdminStatus }) {
    const { label, tone } = ADMIN_STATUS[status];
    return (
        <Badge tone={tone} dot className="font-semibold">
            {label}
        </Badge>
    );
}
