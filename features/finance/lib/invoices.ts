import type {
    InvoiceDetail,
    InvoiceItem,
    InvoiceRow,
} from "@/features/finance/types";
import type { FamilyMember } from "@/features/patients/types";

/** An invoice as the sheet shows it, saved or not. */
export type InvoiceView = Pick<
    InvoiceRow,
    "periodStart" | "periodEnd" | "dueDate" | "total"
> & {
    number: string;
    /** When it was made, or today before it is saved. */
    issued: string;
    billedBy: string | null;
    billedTo: { name: string | null; email: string | null };
    items: readonly InvoiceItem[];
};

export const viewOf = (
    {
        invoice,
        items,
        recipientName,
        contactEmail,
        createdByName,
    }: InvoiceDetail,
    adminName: string | null,
): InvoiceView => ({
    ...invoice,
    number: invoice.reference,
    issued: invoice.createdAt,
    billedBy: createdByName || adminName,
    billedTo: { name: recipientName, email: contactEmail },
    items,
});

/** Every value the form can change. */
const edited = ({
    invoice: { patientId, periodStart, periodEnd, dueDate },
    recipient,
    recipientName,
    items,
}: InvoiceDetail) =>
    JSON.stringify([
        patientId ?? null,
        periodStart ?? null,
        periodEnd ?? null,
        dueDate ?? null,
        recipient ?? null,
        recipientName ?? null,
        items.map(({ description, quantity, unitPrice }) => [
            description ?? null,
            quantity ?? null,
            unitPrice ?? null,
        ]),
    ]);
export const sameInvoice = (a: InvoiceDetail, b: InvoiceDetail) =>
    edited(a) === edited(b);

/** Only these can receive an invoice. */
export const registeredOf = (members: readonly FamilyMember[]) =>
    members.filter(({ status }) => status === "REGISTERED");

/**
 * The member an invoice goes to: the one picked, else the one with the saved
 * name, as the API does not send back who it was. Only an invoice that was not
 * for a family member before (`savedName` null) takes the only one there is, so
 * a saved one never moves to someone else unseen.
 */
export function memberOf(
    registered: readonly FamilyMember[],
    picked: string | null,
    savedName: string | null = null,
): FamilyMember | null {
    const chosen = registered.find(({ id }) => id === picked);
    if (chosen) return chosen;
    const fits =
        savedName === null
            ? registered
            : registered.filter(({ fullName }) => fullName === savedName);
    return fits.length === 1 ? fits[0] : null;
}
