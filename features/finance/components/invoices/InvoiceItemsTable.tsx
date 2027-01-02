import { NOT_RECORDED } from "@/features/clinical/components/ClinicalBits";
import { money } from "@/features/finance/components/FinanceKit";
import type { InvoiceItem } from "@/features/finance/types";

/**
 * The billed services table on an invoice and in the invoice sheet: one row
 * per service, then "Amount due (NGN)" with the total.
 */
export function InvoiceItemsTable({
    items,
    total,
    label = "Invoice items",
}: {
    items: readonly InvoiceItem[];
    total: number | null;
    label?: string;
}) {
    return (
        <div
            role="region"
            aria-label={`${label} table`}
            // A region that scrolls sideways must be reachable by keyboard.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            className="focus-ring-inset overflow-x-auto"
        >
            <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">{label}</caption>
                <thead>
                    <tr className="text-muted-foreground border-border border-b text-xs font-medium">
                        <th scope="col" className="py-3 pr-4 font-medium">
                            Service Type
                        </th>
                        <th scope="col" className="py-3 pr-4 font-medium">
                            Quantity
                        </th>
                        <th scope="col" className="py-3 pr-4 font-medium">
                            Unit Rate
                        </th>
                        <th scope="col" className="py-3 text-right font-medium">
                            Amount
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {items.map((item, index) => (
                        <tr
                            key={index}
                            className="border-border text-foreground border-b"
                        >
                            <td className="py-5 pr-4 wrap-break-word">
                                {item.description || NOT_RECORDED}
                            </td>
                            <td className="py-5 pr-4">
                                {item.quantity ?? NOT_RECORDED}
                            </td>
                            <td className="py-5 pr-4 tabular-nums">
                                {money(item.unitPrice)}
                            </td>
                            <td className="py-5 text-right tabular-nums">
                                {money(item.amount)}
                            </td>
                        </tr>
                    ))}
                </tbody>
                <tfoot>
                    <tr>
                        <th
                            scope="row"
                            colSpan={3}
                            className="text-foreground pt-5 text-sm font-semibold sm:text-base"
                        >
                            <span className="block max-w-24 sm:max-w-none">
                                Amount due (NGN)
                            </span>
                        </th>
                        {/* Pinned, so a phone never shows half of the total. */}
                        <td className="text-foreground sticky right-0 pt-5 text-right text-base font-bold whitespace-nowrap tabular-nums sm:text-2xl">
                            {money(total)}
                        </td>
                    </tr>
                </tfoot>
            </table>
        </div>
    );
}
