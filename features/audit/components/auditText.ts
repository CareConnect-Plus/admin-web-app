import type { AuditEvent } from "@/features/audit/types";
import { humanizeEnum } from "@/lib/format";

/** "Apex Domiciliary Care (TEN-1011)", or just the name or the reference. */
export function entityLabel({ entityName, entityId }: AuditEvent) {
    if (entityName && entityId) return `${entityName} (${entityId})`;
    return entityName ?? entityId;
}

/** "Platform Config" from `PLATFORM_CONFIG`: title case, as in the Figma. */
export function entityTypeLabel(entity: string) {
    return humanizeEnum(entity).replace(/\b[a-z]/g, letter =>
        letter.toUpperCase(),
    );
}
