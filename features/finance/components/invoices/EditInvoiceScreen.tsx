"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { SubmitButton } from "@/components/form/submit-button";
import { ClashDialog } from "@/components/patterns/dialogs";
import { PageHeader } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { TextLink } from "@/features/clinical/components/ClinicalBits";
import { RecordPage } from "@/features/clinical/components/RecordPage";
import { financeApi } from "@/features/finance/api/financeApi";
import {
    askAgain,
    financeMutations,
    financeQueries,
    showRecord,
} from "@/features/finance/api/financeQueries";
import { financeBreadcrumb } from "@/features/finance/components/FinanceKit";
import { INVOICE_REFUSALS } from "@/features/finance/components/invoices/CreateInvoiceScreen";
import { InvoiceForm } from "@/features/finance/components/invoices/InvoiceForm";
import { useInvoiceFormController } from "@/features/finance/hooks/useInvoiceFormController";
import { useLeaveInvoice } from "@/features/finance/hooks/useLeaveInvoice";
import { refusedBy } from "@/features/finance/lib/act";
import { sameInvoice } from "@/features/finance/lib/invoices";
import type { InvoiceDetail, InvoiceInput } from "@/features/finance/types";
import { useClash } from "@/hooks/useClash";
import { toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";
import { checkClash, sendOnce, type SaveResult } from "@/lib/saving";

const BREADCRUMB = financeBreadcrumb(
    { label: "Invoices", href: "/finance/invoices" },
    "Edit invoice",
);

/** Edit a draft (spec 0010 AC-23). Saving never sends it. */
export function EditInvoiceScreen({ id }: { id: string }) {
    const query = useQuery(financeQueries.invoice(id));
    return (
        <RecordPage query={query} label="this invoice" fresh>
            {detail => <EditInvoice id={id} saved={detail} />}
        </RecordPage>
    );
}

function EditInvoice({ id, saved }: { id: string; saved: InvoiceDetail }) {
    // What the form opened with. A refresh never replaces what was typed.
    const [opened, setOpened] = React.useState({ detail: saved, version: 0 });
    const { invoice } = opened.detail;
    const path = `/finance/invoices/${encodeURIComponent(id)}`;
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={`Edit ${invoice.reference}`}
                description="Saving keeps it as a draft. Send it from its own page."
                breadcrumb={BREADCRUMB}
            />
            {invoice.status === "DRAFT" ? (
                <EditForm
                    key={opened.version}
                    id={id}
                    opened={opened.detail}
                    path={path}
                    onReload={detail =>
                        setOpened(({ version }) => ({
                            detail,
                            version: version + 1,
                        }))
                    }
                />
            ) : (
                <Alert tone="warning" title="This invoice is no longer a draft">
                    It cannot be changed.{" "}
                    <TextLink href={path}>View the invoice</TextLink>
                </Alert>
            )}
        </div>
    );
}

function EditForm({
    id,
    opened,
    path,
    onReload,
}: {
    id: string;
    opened: InvoiceDetail;
    path: string;
    /** Starts the form again from the newest values. */
    onReload: (newest: InvoiceDetail) => void;
}) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const clash = useClash();
    const { deletedElsewhere } = useLeaveInvoice(id);
    const updating = useMutation(
        financeMutations.updateInvoice(queryClient, id),
    );

    const save = async (input: InvoiceInput): Promise<SaveResult> => {
        const newest = await checkClash({
            read: () => financeApi.invoice(id),
            found: now =>
                now.invoice.status !== "DRAFT"
                    ? "reload"
                    : sameInvoice(now, opened)
                      ? "none"
                      : "ask",
            ask: clash.ask,
            reload: now => {
                void showRecord(queryClient, "invoices", id, now);
                onReload(now);
            },
            onGone: deletedElsewhere,
        });
        if (!newest) return "kept";
        let gone = false;
        const result = await sendOnce(
            async () => {
                try {
                    await refusedBy(INVOICE_REFUSALS, () =>
                        updating.mutateAsync({ ...input, send: false }),
                    );
                } catch (thrown) {
                    const { status } = toApiClientError(thrown);
                    if (status === 409) askAgain(queryClient, "invoices");
                    if (status !== 404) throw thrown;
                    gone = true;
                }
            },
            () => askAgain(queryClient, "invoices"),
            { money: true },
        );
        if (gone) {
            deletedElsewhere();
            return "kept";
        }
        if (result === "saved") {
            notify.success(
                "Draft saved",
                `${opened.invoice.reference} is still a draft.`,
            );
            router.push(path);
        }
        return result;
    };
    const controller = useInvoiceFormController({
        saved: opened,
        onReady: save,
    });

    return (
        <>
            <InvoiceForm
                controller={controller}
                saved={opened}
                cancelHref={path}
                submit={
                    <SubmitButton formik={controller.formik}>
                        Save Draft
                    </SubmitButton>
                }
            />
            <ClashDialog {...clash.dialog} />
        </>
    );
}
