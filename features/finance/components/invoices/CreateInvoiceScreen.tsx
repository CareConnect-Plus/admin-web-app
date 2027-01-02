"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { SubmitButton } from "@/components/form/submit-button";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { PageHeader } from "@/components/patterns/page";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { TextLink } from "@/features/clinical/components/ClinicalBits";
import {
    askAgain,
    financeMutations,
} from "@/features/finance/api/financeQueries";
import {
    RunBlock,
    financeBreadcrumb,
} from "@/features/finance/components/FinanceKit";
import { InvoiceForm } from "@/features/finance/components/invoices/InvoiceForm";
import { InvoiceSheet } from "@/features/finance/components/invoices/InvoiceSheet";
import {
    invoiceFieldOf,
    useInvoiceFormController,
} from "@/features/finance/hooks/useInvoiceFormController";
import { usePatientChoices } from "@/features/finance/hooks/usePatientChoices";
import { useRun } from "@/features/finance/hooks/useRun";
import { refusedBy } from "@/features/finance/lib/act";
import { todayInLagos } from "@/features/finance/lib/days";
import type { InvoiceView } from "@/features/finance/lib/invoices";
import { lineAmount, sumAmounts } from "@/features/finance/rules";
import type { InvoiceDetail, InvoiceInput } from "@/features/finance/types";
import type { FamilyMember } from "@/features/patients/types";
import { notify } from "@/lib/notify";
import { useAppSelector } from "@/redux/hook";

const BREADCRUMB = financeBreadcrumb(
    { label: "Invoices", href: "/finance/invoices" },
    "Generate invoice",
);

/** Says what `NO_FAMILY_MEMBER` means, beside the recipient. */
export const INVOICE_REFUSALS = {
    NO_FAMILY_MEMBER:
        "This patient has no registered family member. Choose the patient.",
};

/**
 * Generate Invoice (spec 0010 AC-22): the form, then the invoice sheet to save
 * it as a draft or send it.
 */
export function CreateInvoiceScreen() {
    const router = useRouter();
    const queryClient = useQueryClient();
    const user = useAppSelector(selectUser);
    const { options } = usePatientChoices();
    const creating = useMutation(financeMutations.createInvoice(queryClient));
    const run = useRun("invoice");
    const [draft, setDraft] = React.useState<{
        input: InvoiceInput;
        view: InvoiceView;
    } | null>(null);
    const [sheetOpen, setSheetOpen] = React.useState(false);

    const review = (input: InvoiceInput, member: FamilyMember | null) => {
        if (run.blocked) return; // Enter in the form gets here too.
        const items = input.services.map(
            ({ type = null, quantity = 0, unitRate = 0 }) => ({
                description: type,
                quantity,
                unitPrice: unitRate,
                amount: lineAmount(quantity, unitRate),
            }),
        );
        const patient = options.find(({ id }) => id === input.patientId);
        setDraft({
            input,
            view: {
                ...input,
                number: "Given when saved",
                issued: todayInLagos(),
                billedBy: user?.fullName ?? null,
                billedTo:
                    input.recipient === "FAMILY"
                        ? {
                              name: member?.fullName ?? "Family member",
                              email: member?.email ?? null,
                          }
                        : { name: patient?.name ?? null, email: null },
                items,
                total: sumAmounts(items.map(({ amount }) => amount)),
            },
        });
        setSheetOpen(true);
    };
    const controller = useInvoiceFormController({ onReady: review });
    const { formik } = controller;

    const save = async (send: boolean) => {
        if (!draft) return;
        let made: InvoiceDetail | null = null;
        const result = await run.send(
            async () => {
                made = await refusedBy(INVOICE_REFUSALS, () =>
                    creating.mutateAsync({ ...draft.input, send }),
                );
            },
            () => askAgain(queryClient, "invoices"),
        );
        if (result === "lost") return; // The form now asks to check first.
        if (typeof result === "object") {
            formik.setFieldError(
                invoiceFieldOf(result.refused),
                result.refused,
            );
            return;
        }
        if (result === "kept") throw new Error("Nothing was saved");
        const { invoice, recipientName } = made!;
        if (send)
            notify.success(
                "Invoice sent",
                `${invoice.reference} was sent to ${recipientName || "the recipient"}.`,
            );
        else
            notify.success(
                "Draft saved",
                `${invoice.reference} is saved as a draft.`,
            );
        router.push(`/finance/invoices/${encodeURIComponent(invoice.id)}`);
    };

    const button = (
        <SubmitButton formik={formik}>Generate Invoice</SubmitButton>
    );
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Generate Invoice"
                description="Choose a patient and billing period. Review the draft before sending."
                breadcrumb={BREADCRUMB}
            />
            <RunBlock
                run={run}
                title="The last invoice may have been saved"
                tick="I checked the list and want to send this one"
            >
                No answer came back.{" "}
                <TextLink href="/finance/invoices">Check the list</TextLink>{" "}
                before you send another.
            </RunBlock>
            <InvoiceForm
                controller={controller}
                cancelHref="/finance/invoices"
                submit={
                    run.blocked ? (
                        <DisabledReason reason={run.blocked}>
                            {button}
                        </DisabledReason>
                    ) : (
                        button
                    )
                }
            />
            <InvoiceSheet
                open={sheetOpen}
                onOpenChange={setSheetOpen}
                invoice={draft?.view ?? null}
                onSaveDraft={() => save(false)}
                onSend={() => save(true)}
            />
        </div>
    );
}
