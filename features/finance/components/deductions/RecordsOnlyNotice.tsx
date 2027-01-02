import { Alert } from "@/components/ui/alert";

/** On the list, each record and the form (spec 0010 AC-25). */
export function RecordsOnlyNotice() {
    return (
        <Alert tone="info" title="These deductions are kept for your records">
            They do not change what carers are paid. Carer pay still uses the
            platform fee and tax.
        </Alert>
    );
}
