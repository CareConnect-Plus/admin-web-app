"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusIcon, Trash2Icon, WalletIcon } from "lucide-react";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import {
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { Button, buttonVariants } from "@/components/ui/button";
import {
    InvoiceSheet,
    type InvoiceDraft,
} from "@/features/finance/components/invoices/InvoiceSheet";
import {
    EMPTY_LINE,
    useCreateInvoiceController,
} from "@/features/finance/hooks/useCreateInvoiceController";
import { SERVICE_TYPES } from "@/features/finance/stubs/invoices";
import { PATIENTS } from "@/features/finance/stubs/people";
import { notify } from "@/lib/notify";

const BREADCRUMB: BreadcrumbItem[] = [
    { label: "Finance", href: "/finance", icon: WalletIcon },
    { label: "Invoices", href: "/finance/invoices" },
    { label: "Generate invoice" },
];

const PATIENT_OPTIONS = PATIENTS.map(p => ({
    value: p.id,
    label: `${p.name} · ${p.code}`,
}));

const SERVICE_OPTIONS = SERVICE_TYPES.map(t => ({
    value: t.value,
    label: t.label,
}));

const RECIPIENT_OPTIONS = [
    { value: "FAMILY", label: "Registered family member" },
    { value: "PATIENT", label: "Patient" },
];

/**
 * Generate Invoice (spec 0010): invoice setup on the left, the services on
 * the right. Generate opens the draft in the invoice sheet to save or send.
 * UI only: saving and sending resolve locally.
 */
export function CreateInvoiceScreen() {
    const router = useRouter();
    const [draft, setDraft] = React.useState<InvoiceDraft | null>(null);
    const [sheetOpen, setSheetOpen] = React.useState(false);
    const { formik, isLoading } = useCreateInvoiceController(next => {
        setDraft(next);
        setSheetOpen(true);
    });

    const items = formik.values.items;

    const finish = async (kind: "draft" | "send") => {
        // STUB: becomes the create invoice mutation.
        await new Promise(resolve => setTimeout(resolve, 500));
        if (kind === "send" && draft) {
            const to =
                draft.recipient === "PATIENT"
                    ? draft.patient.email
                    : draft.patient.familyContact.email;
            notify.success(
                "Invoice sent",
                `${draft.number} was sent to ${to}.`,
            );
        } else {
            notify.success(
                "Draft saved",
                `${draft?.number} is saved as a draft.`,
            );
        }
        router.push("/finance/invoices");
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Generate Invoice"
                description="Choose a patient and billing period. Review the draft before sending."
                breadcrumb={BREADCRUMB}
            />

            <Form formik={formik} className="flex flex-col gap-8">
                <div className="grid items-start gap-5 xl:grid-cols-2">
                    <SectionCard title="Invoice Setup">
                        <div className="flex flex-col gap-5">
                            <SelectField
                                label="Patient"
                                placeholder="Select patient"
                                required
                                options={PATIENT_OPTIONS}
                                field={formik.getFieldProps("patientId")}
                                meta={formik.getFieldMeta("patientId")}
                                helpers={formik.getFieldHelpers("patientId")}
                            />
                            <div className="grid gap-4 sm:grid-cols-2">
                                <DateField
                                    label="Billing Period Starts"
                                    required
                                    field={formik.getFieldProps("periodStart")}
                                    meta={formik.getFieldMeta("periodStart")}
                                    helpers={formik.getFieldHelpers(
                                        "periodStart",
                                    )}
                                />
                                <DateField
                                    label="Billing Period Ends"
                                    required
                                    minDate={
                                        formik.values.periodStart ?? undefined
                                    }
                                    field={formik.getFieldProps("periodEnd")}
                                    meta={formik.getFieldMeta("periodEnd")}
                                    helpers={formik.getFieldHelpers(
                                        "periodEnd",
                                    )}
                                />
                            </div>
                            <DateField
                                label="Payment Due Date"
                                placeholder="Select payment due date"
                                required
                                minDate={formik.values.periodStart ?? undefined}
                                field={formik.getFieldProps("dueDate")}
                                meta={formik.getFieldMeta("dueDate")}
                                helpers={formik.getFieldHelpers("dueDate")}
                            />
                            <RadioCardField
                                label="Billing Recipient"
                                required
                                columns={2}
                                options={RECIPIENT_OPTIONS}
                                field={formik.getFieldProps("recipient")}
                                meta={formik.getFieldMeta("recipient")}
                                helpers={formik.getFieldHelpers("recipient")}
                            />
                        </div>
                    </SectionCard>

                    <SectionCard title="Services Rendered">
                        <ol className="flex flex-col gap-6">
                            {items.map((_, index) => (
                                <li
                                    key={index}
                                    className="border-border flex flex-col gap-4 not-first:border-t not-first:pt-6"
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <h3 className="text-foreground text-base font-semibold">
                                            {`Item ${index + 1}`}
                                        </h3>
                                        {items.length > 1 && (
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                aria-label={`Remove item ${index + 1}`}
                                                onClick={() =>
                                                    void formik.setFieldValue(
                                                        "items",
                                                        items.filter(
                                                            (_line, i) =>
                                                                i !== index,
                                                        ),
                                                    )
                                                }
                                            >
                                                <Trash2Icon aria-hidden="true" />
                                            </Button>
                                        )}
                                    </div>
                                    <SelectField
                                        label="Service Type"
                                        placeholder="Select service type"
                                        required
                                        options={SERVICE_OPTIONS}
                                        field={formik.getFieldProps(
                                            `items.${index}.service`,
                                        )}
                                        meta={formik.getFieldMeta(
                                            `items.${index}.service`,
                                        )}
                                        helpers={formik.getFieldHelpers(
                                            `items.${index}.service`,
                                        )}
                                    />
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <TextField
                                            label="Quantity"
                                            placeholder="Enter quantity"
                                            inputMode="numeric"
                                            required
                                            field={formik.getFieldProps(
                                                `items.${index}.quantity`,
                                            )}
                                            meta={formik.getFieldMeta(
                                                `items.${index}.quantity`,
                                            )}
                                        />
                                        <TextField
                                            label="Unit Rate"
                                            placeholder="Enter amount"
                                            inputMode="decimal"
                                            prefix="₦"
                                            required
                                            field={formik.getFieldProps(
                                                `items.${index}.unitRate`,
                                            )}
                                            meta={formik.getFieldMeta(
                                                `items.${index}.unitRate`,
                                            )}
                                        />
                                    </div>
                                </li>
                            ))}
                        </ol>
                        <div className="flex justify-end">
                            <Button
                                variant="secondary"
                                onClick={() =>
                                    void formik.setFieldValue("items", [
                                        ...items,
                                        EMPTY_LINE,
                                    ])
                                }
                            >
                                <PlusIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                                Add Another Service
                            </Button>
                        </div>
                    </SectionCard>
                </div>

                <div className="flex justify-end gap-3">
                    <Link
                        href="/finance/invoices"
                        className={buttonVariants({ variant: "secondary" })}
                    >
                        Cancel
                    </Link>
                    <SubmitButton formik={formik} loading={isLoading}>
                        Generate Invoice
                    </SubmitButton>
                </div>
            </Form>

            <InvoiceSheet
                open={sheetOpen}
                onOpenChange={setSheetOpen}
                invoice={draft}
                onSaveDraft={() => finish("draft")}
                onSend={() => finish("send")}
            />
        </div>
    );
}
