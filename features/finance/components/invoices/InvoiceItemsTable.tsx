import { formatMoney } from "@/lib/format";
import {
    formatQuantity,
    invoiceTotal,
    type InvoiceItem,
} from "@/features/finance/stubs/invoices";

/**
 * The billed services table on an invoice and in the invoice sheet: one row
 * per service, then "Amount due (NGN)" with the total.
 */
export function InvoiceItemsTable({
    items,
    label = "Invoice items",
}: {
    items: readonly InvoiceItem[];
    label?: string;
}) {
    return (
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
                        key={`${item.service}-${index}`}
                        className="border-border text-foreground border-b"
                    >
                        <td className="py-5 pr-4">{item.service}</td>
                        <td className="py-5 pr-4">{formatQuantity(item)}</td>
                        <td className="py-5 pr-4 tabular-nums">
                            {formatMoney(item.unitRate)}
                        </td>
                        <td className="py-5 text-right tabular-nums">
                            {formatMoney(item.quantity * item.unitRate)}
                        </td>
                    </tr>
                ))}
            </tbody>
            <tfoot>
                <tr>
                    <th
                        scope="row"
                        colSpan={3}
                        className="text-foreground pt-5 text-base font-semibold"
                    >
                        Amount due (NGN)
                    </th>
                    <td className="text-foreground pt-5 text-right text-2xl font-bold tabular-nums">
                        {formatMoney(invoiceTotal(items))}
                    </td>
                </tr>
            </tfoot>
        </table>
    );
}
