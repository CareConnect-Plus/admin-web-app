import type { Metadata } from "next";

import { EditDeductionScreen } from "@/features/finance/components/deductions/EditDeductionScreen";

export const metadata: Metadata = {
    title: "Edit deduction",
};

/** Edit a staff type's deductions (spec 0010). */
export default async function EditDeductionPage(
    props: PageProps<"/finance/deductions/edit/[id]">,
) {
    const { id } = await props.params;
    return <EditDeductionScreen id={decodeURIComponent(id)} />;
}
