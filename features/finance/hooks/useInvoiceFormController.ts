"use client";

import { useQuery } from "@tanstack/react-query";
import { useFormik, validateYupSchema, yupToFormErrors } from "formik";
import * as Yup from "yup";

import { memberOf, registeredOf } from "@/features/finance/lib/invoices";
import {
    SERVICE_NAME_MAX,
    amountRule,
    amountText,
    parseAmount,
} from "@/features/finance/rules";
import type {
    InvoiceDetail,
    InvoiceInput,
    Recipient,
} from "@/features/finance/types";
import { patientsQueries } from "@/features/patients/api/patientsQueries";
import type { FamilyMember } from "@/features/patients/types";
import { useCan } from "@/features/permissions/hooks/useCan";
import type { SaveResult } from "@/lib/saving";

export type InvoiceLineValues = {
    service: string;
    quantity: string;
    unitRate: string;
};
export type InvoiceValues = {
    patientId: string | null;
    periodStart: string | null;
    periodEnd: string | null;
    dueDate: string | null;
    recipient: Recipient | null;
    /** Only what the admin picked. `member` is who the invoice goes to. */
    familyMemberId: string | null;
    items: InvoiceLineValues[];
};

export const EMPTY_LINE: InvoiceLineValues = {
    service: "",
    quantity: "",
    unitRate: "",
};

const EMPTY: InvoiceValues = {
    patientId: null,
    periodStart: null,
    periodEnd: null,
    dueDate: null,
    recipient: null,
    familyMemberId: null,
    items: [EMPTY_LINE],
};

/** A saved draft's values. What is missing starts empty and must be filled. */
const valuesOf = ({
    invoice,
    recipient,
    items,
}: InvoiceDetail): InvoiceValues => ({
    patientId: invoice.patientId ?? null,
    periodStart: invoice.periodStart ?? null,
    periodEnd: invoice.periodEnd ?? null,
    dueDate: invoice.dueDate ?? null,
    recipient:
        recipient === "PATIENT" || recipient === "FAMILY" ? recipient : null,
    familyMemberId: null,
    items:
        items.length === 0
            ? [EMPTY_LINE]
            : items.map(({ description, quantity, unitPrice }) => ({
                  service: description ?? "",
                  quantity: amountText(quantity),
                  unitRate: amountText(unitPrice),
              })),
});

const notBefore = (message: string) => ({
    name: "not before the start",
    message,
    test: (value: string | null | undefined, ctx: Yup.TestContext) =>
        !value || !ctx.parent.periodStart || value >= ctx.parent.periodStart,
});

/** What the form knows about the patient's family. */
type Family =
    | { state: "loading" }
    | { state: "unknown" }
    | { state: "known"; registered: FamilyMember[] };

const schemaFor = (family: Family, member: FamilyMember | null) =>
    Yup.object({
        patientId: Yup.string().nullable().required("Select a patient"),
        periodStart: Yup.string().nullable().required("Select the start date"),
        periodEnd: Yup.string()
            .nullable()
            .required("Select the end date")
            .test(notBefore("The end date cannot be before the start date")),
        dueDate: Yup.string()
            .nullable()
            .required("Select the payment due date")
            .test(
                notBefore(
                    "The due date cannot be before the billing period starts",
                ),
            ),
        recipient: Yup.string()
            .nullable()
            .required("Choose who receives the invoice")
            .test("family", "Choose the patient", (value, ctx) => {
                if (value !== "FAMILY") return true;
                if (family.state === "loading")
                    return ctx.createError({
                        message:
                            "We are still loading the family members. Try again in a moment.",
                    });
                return family.state === "unknown" ||
                    family.registered.length > 0
                    ? true
                    : ctx.createError({
                          message:
                              "This patient has no registered family member. Choose the patient.",
                      });
            }),
        familyMemberId: Yup.string()
            .nullable()
            .test(
                "member",
                "Choose a family member",
                (_value, ctx) =>
                    ctx.parent.recipient !== "FAMILY" ||
                    family.state !== "known" ||
                    family.registered.length === 0 ||
                    member !== null,
            ),
        items: Yup.array()
            .of(
                Yup.object({
                    service: Yup.string()
                        .trim()
                        .required("Enter the service")
                        .max(
                            SERVICE_NAME_MAX,
                            `Use ${SERVICE_NAME_MAX} characters or fewer`,
                        ),
                    quantity: amountRule(
                        "Enter a quantity",
                        "Enter a number above 0, such as 4 or 1.5",
                    ),
                    unitRate: amountRule("Enter the unit rate"),
                }),
            )
            .min(1, "Add at least one service"),
    });

/** The field a server message is about. Its words are all we have to go on. */
export const invoiceFieldOf = (message: string): keyof InvoiceValues => {
    if (/family|recipient/i.test(message)) return "recipient";
    if (/due/i.test(message)) return "dueDate";
    if (/start/i.test(message)) return "periodStart";
    if (/period|end/i.test(message)) return "periodEnd";
    return "patientId";
};

/**
 * Generate Invoice and Edit Invoice (AC-22, AC-23): patient, billing period,
 * due date, recipient and the services. `onReady` gets what the API needs once
 * the values are valid.
 */
export function useInvoiceFormController({
    saved,
    onReady,
}: {
    /** The draft being edited. */
    saved?: InvoiceDetail;
    onReady: (
        input: InvoiceInput,
        member: FamilyMember | null,
    ) => Promise<SaveResult> | void;
}) {
    const mayReadPatients = useCan("PATIENT_CARE.read");
    const initialValues = saved ? valuesOf(saved) : EMPTY;
    const formik = useFormik<InvoiceValues>({
        initialValues,
        validate: values => {
            const schema = schemaFor(family, memberFor(values));
            try {
                validateYupSchema(values, schema, true);
                return {};
            } catch (error) {
                return yupToFormErrors<InvoiceValues>(error);
            }
        },
        onSubmit: async (values, helpers) => {
            const { patientId, periodStart, periodEnd, dueDate, recipient } =
                values;
            if (!patientId || !periodStart || !periodEnd || !dueDate) return;
            if (!recipient) return;
            const member = recipient === "FAMILY" ? memberFor(values) : null;
            const result = await onReady(
                {
                    patientId,
                    periodStart,
                    periodEnd,
                    dueDate,
                    recipient,
                    ...(member ? { familyMemberId: member.id } : {}),
                    services: values.items.map(line => ({
                        type: line.service.trim(),
                        quantity: parseAmount(line.quantity) ?? undefined,
                        unitRate: parseAmount(line.unitRate) ?? undefined,
                    })),
                    send: false,
                },
                member,
            );
            if (typeof result === "object")
                helpers.setFieldError(
                    invoiceFieldOf(result.refused),
                    result.refused,
                );
        },
    });

    const { patientId } = formik.values;
    const members = useQuery({
        ...patientsQueries.family(patientId ?? ""),
        enabled: mayReadPatients && patientId !== null,
    });
    // Without access, or when the call fails, the server decides.
    const family: Family =
        !mayReadPatients || patientId === null || members.isError
            ? { state: "unknown" }
            : members.data
              ? { state: "known", registered: registeredOf(members.data) }
              : { state: "loading" };
    function memberFor({ patientId: id, familyMemberId }: InvoiceValues) {
        if (family.state !== "known") return null;
        const wasForFamily =
            saved?.recipient === "FAMILY" && saved.invoice.patientId === id;
        return memberOf(
            family.registered,
            familyMemberId,
            // A missing name matches nobody, so the admin chooses again.
            wasForFamily ? (saved.recipientName ?? "") : null,
        );
    }

    return {
        formik,
        family,
        member: memberFor(formik.values),
        /** The admin must choose the member: nothing else says who it is. */
        asksMember:
            family.state === "known" &&
            family.registered.length > 0 &&
            (family.registered.length > 1 ||
                memberFor({ ...formik.values, familyMemberId: null }) === null),
    };
}
