"use client";

import type * as React from "react";
import Link from "next/link";
import { PlusIcon, Trash2Icon } from "lucide-react";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import { SectionCard } from "@/components/patterns/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { patientOptions } from "@/features/clinical/components/reviews/ScheduleReviewDialog";
import {
    EMPTY_LINE,
    type useInvoiceFormController,
} from "@/features/finance/hooks/useInvoiceFormController";
import {
    SERVICE_NAME_MAX,
    SERVICE_SUGGESTIONS,
} from "@/features/finance/rules";
import type { InvoiceDetail } from "@/features/finance/types";
import { usePatientChoices } from "@/features/finance/hooks/usePatientChoices";

/**
 * The fields of an invoice, new or a draft: the setup on the left, the
 * services on the right, then Cancel and the page's own button.
 */
export function InvoiceForm({
    controller: { formik, family, member, asksMember },
    saved,
    cancelHref,
    submit,
}: {
    controller: ReturnType<typeof useInvoiceFormController>;
    /** The draft being edited, whose patient may have left the picker. */
    saved?: InvoiceDetail;
    cancelHref: string;
    submit: React.ReactNode;
}) {
    const { items, patientId, recipient, periodStart } = formik.values;
    const patients = usePatientChoices(saved?.invoice);
    const registered = family.state === "known" ? family.registered : null;
    const noFamily = registered?.length === 0;

    return (
        <Form formik={formik} className="flex flex-col gap-8">
            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
                <SectionCard title="Invoice Setup">
                    <div className="flex flex-col gap-5">
                        <SelectField
                            label="Patient"
                            placeholder={patients.placeholder}
                            hint={patients.hint}
                            required
                            options={patientOptions(patients.options)}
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
                                helpers={formik.getFieldHelpers("periodStart")}
                            />
                            <DateField
                                label="Billing Period Ends"
                                required
                                minDate={periodStart ?? undefined}
                                field={formik.getFieldProps("periodEnd")}
                                meta={formik.getFieldMeta("periodEnd")}
                                helpers={formik.getFieldHelpers("periodEnd")}
                            />
                        </div>
                        <DateField
                            label="Payment Due Date"
                            placeholder="Select payment due date"
                            required
                            minDate={periodStart ?? undefined}
                            field={formik.getFieldProps("dueDate")}
                            meta={formik.getFieldMeta("dueDate")}
                            helpers={formik.getFieldHelpers("dueDate")}
                        />
                        <RadioCardField
                            label="Billing Recipient"
                            required
                            columns={2}
                            options={[
                                {
                                    value: "FAMILY",
                                    label: "Registered family member",
                                    disabled: noFamily,
                                    description: noFamily
                                        ? "This patient has no registered family member"
                                        : undefined,
                                },
                                { value: "PATIENT", label: "Patient" },
                            ]}
                            field={formik.getFieldProps("recipient")}
                            meta={formik.getFieldMeta("recipient")}
                            helpers={formik.getFieldHelpers("recipient")}
                        />
                        {recipient === "FAMILY" &&
                            patientId &&
                            registered &&
                            asksMember && (
                                <SelectField
                                    label="Family Member"
                                    placeholder="Select family member"
                                    required
                                    options={registered.map(
                                        ({ id, fullName, email }) => ({
                                            value: id,
                                            label:
                                                [fullName, email]
                                                    .filter(Boolean)
                                                    .join(" · ") ||
                                                "Family member",
                                        }),
                                    )}
                                    field={{
                                        ...formik.getFieldProps(
                                            "familyMemberId",
                                        ),
                                        value: member?.id ?? null,
                                    }}
                                    meta={formik.getFieldMeta("familyMemberId")}
                                    helpers={formik.getFieldHelpers(
                                        "familyMemberId",
                                    )}
                                />
                            )}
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
                                <TextField
                                    label="Service Type"
                                    placeholder="Enter or pick a service"
                                    required
                                    maxLength={SERVICE_NAME_MAX}
                                    autoComplete="off"
                                    suggestions={SERVICE_SUGGESTIONS}
                                    field={formik.getFieldProps(
                                        `items.${index}.service`,
                                    )}
                                    meta={formik.getFieldMeta(
                                        `items.${index}.service`,
                                    )}
                                />
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <TextField
                                        label="Quantity"
                                        placeholder="Enter quantity"
                                        inputMode="decimal"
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
                    href={cancelHref}
                    className={buttonVariants({ variant: "secondary" })}
                >
                    Cancel
                </Link>
                {submit}
            </div>
        </Form>
    );
}
