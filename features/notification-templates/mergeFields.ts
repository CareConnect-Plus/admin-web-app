/*
 * The fields an email can carry. The backend refuses any other
 * (`UNKNOWN_MERGE_FIELD`).
 */
export const MERGE_FIELDS = [
    {
        token: "{{organization_name}}",
        description: "Tenant’s organisation name",
        sample: "Bright Care",
    },
    {
        token: "{{renewal_date}}",
        description: "Subscription expiry date",
        sample: "31 January 2027",
    },
] as const;

/** Text cut into plain parts and known merge fields, in order. */
export function splitMergeFields(text: string) {
    return text
        .split(/(\{\{organization_name\}\}|\{\{renewal_date\}\})/)
        .filter(part => part !== "")
        .map(part => ({
            text: part,
            isField: MERGE_FIELDS.some(field => field.token === part),
        }));
}

/** True when curly brackets are left over: an unknown or broken merge field. */
export function hasUnknownMergeField(text: string) {
    return splitMergeFields(text).some(
        part => !part.isField && /\{\{|\}\}/.test(part.text),
    );
}

/** STUB: becomes `GET /sys/notification-templates/{id}/preview` for a saved template. */
export function fillSampleData(text: string) {
    return MERGE_FIELDS.reduce(
        (filled, { token, sample }) => filled.replaceAll(token, sample),
        text,
    );
}
