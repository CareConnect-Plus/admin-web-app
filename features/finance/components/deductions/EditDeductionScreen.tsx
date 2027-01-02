"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { PageHeader } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { TextLink } from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { financeQueries } from "@/features/finance/api/financeQueries";
import { EditDeductionForm } from "@/features/finance/components/deductions/DeductionFormScreen";
import { RecordsOnlyNotice } from "@/features/finance/components/deductions/RecordsOnlyNotice";
import { financeBreadcrumb } from "@/features/finance/components/FinanceKit";
import type { DeductionDetail } from "@/features/finance/types";

const BREADCRUMB = financeBreadcrumb(
    { label: "Deductions", href: "/finance/deductions" },
    "Edit deduction",
);

/** Edit Deduction: the form, filled from the newest record (spec 0010). */
export function EditDeductionScreen({ id }: { id: string }) {
    const query = useQuery(financeQueries.deduction(id));
    return (
        <RecordPage query={query} label="this deduction set" fresh>
            {detail => <EditDeduction id={id} saved={detail} />}
        </RecordPage>
    );
}

function EditDeduction({ id, saved }: { id: string; saved: DeductionDetail }) {
    // What the form opened with. A refresh never replaces what was typed.
    const [opened, setOpened] = React.useState({ detail: saved, version: 0 });
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Edit Deduction"
                description="Update the deduction rates kept for this staff type."
                breadcrumb={BREADCRUMB}
            />
            <RecordsOnlyNotice />
            {opened.detail.deduction.status === "ARCHIVED" ? (
                <Alert tone="warning" title="This deduction set is archived">
                    It cannot be changed.{" "}
                    <TextLink
                        href={`/finance/deductions/${encodeURIComponent(id)}`}
                    >
                        View the deductions
                    </TextLink>
                </Alert>
            ) : (
                <EditDeductionForm
                    key={opened.version}
                    id={id}
                    opened={opened.detail}
                    onReload={detail =>
                        setOpened(({ version }) => ({
                            detail,
                            version: version + 1,
                        }))
                    }
                />
            )}
        </div>
    );
}
