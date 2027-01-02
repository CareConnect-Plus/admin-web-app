import { isUuid } from "@/features/audit/lib/filters";
import type { AuditEvent } from "@/features/audit/types";
import { humanizeEnum } from "@/lib/format";

/**
 * "Apex Domiciliary Care (TEN-1011)". An ID nobody can read is left out, and
 * with no name it is the entity type.
 */
export function entityLabel({ entity, entityName, entityId }: AuditEvent) {
    if (!entityName) return entity && entityTypeLabel(entity);
    return entityId && !isUuid(entityId)
        ? `${entityName} (${entityId})`
        : entityName;
}

/** "Platform Config" from `PLATFORM_CONFIG`: title case, as in the Figma. */
export function entityTypeLabel(entity: string) {
    return humanizeEnum(entity).replace(/\b[a-z]/g, letter =>
        letter.toUpperCase(),
    );
}
