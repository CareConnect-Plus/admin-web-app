import { Badge } from "@/components/ui/badge";
import { styleOf } from "@/features/patients/patientLabels";
import { VISIT_STATUS } from "@/features/visits/visitLabels";

/** A visit's status. One the API adds later shows as a neutral badge. */
export function VisitStatusBadge({ status }: { status: string }) {
    const { label, tone } = styleOf(VISIT_STATUS, status);
    return (
        <Badge tone={tone} size="sm" dot>
            {label}
        </Badge>
    );
}
