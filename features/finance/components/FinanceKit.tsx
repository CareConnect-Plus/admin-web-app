"use client";

import * as React from "react";
import { WalletIcon } from "lucide-react";

import { RadioGroupField } from "@/components/form/radio-group-field";
import { TextareaField } from "@/components/form/textarea-field";
import type { BreadcrumbItem } from "@/components/patterns/page";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import {
    NOT_RECORDED,
    TextLink,
} from "@/features/clinical/components/ClinicalBits";
import {
    ExportButton,
    formatDeduction,
} from "@/features/finance/components/FinanceBits";
import {
    useReasonController,
    useResultController,
} from "@/features/finance/hooks/useReasonController";
import type { useRun } from "@/features/finance/hooks/useRun";
import { REASON } from "@/features/finance/rules";
import {
    DialogForm,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import { useCan } from "@/features/permissions/hooks/useCan";
import type { PermissionCheck } from "@/features/permissions/types";
import { downloadCsv, type CsvColumn } from "@/lib/csv";
import { formatDate, formatMoney } from "@/lib/format";
import type { SaveResult } from "@/lib/saving";
import { cn } from "@/lib/utils";

/* What the seven finance pages share (spec 0010). */

/** "Finance > <section> > <page>", as on every finance record. */
export const financeBreadcrumb = (
    section: { label: string; href: string },
    page: string,
): BreadcrumbItem[] => [
    { label: "Finance", href: "/finance", icon: WalletIcon },
    section,
    { label: page },
];

/** "₦2,500.00". A missing amount reads "Not recorded", never 0. */
export const money = (value: number | null | undefined) =>
    value === null || value === undefined ? NOT_RECORDED : formatMoney(value);
/** "−₦240.00", or "Not recorded". */
export const takenOff = (value: number | null | undefined) =>
    value === null || value === undefined
        ? NOT_RECORDED
        : formatDeduction(value);
/** "30 Nov 2026", or "Not recorded". */
export const day = (value: string | null | undefined) =>
    value ? formatDate(value) : NOT_RECORDED;

/** "1 Oct 2026 to 31 Oct 2026", with whichever end is known. */
export const period = (start: string | null, end: string | null) => {
    if (start && end) return `${formatDate(start)} to ${formatDate(end)}`;
    return end ? `Up to ${formatDate(end)}` : day(start);
};

/** A record another module owns: a link only for an admin who may read it. */
function ModuleLink({
    permission,
    path,
    id,
    children,
}: {
    permission: PermissionCheck;
    path: string;
    id: string | null;
    children: string;
}) {
    const allowed = useCan(permission);
    if (!id || !allowed) return children;
    return (
        <TextLink href={`${path}/${encodeURIComponent(id)}`}>
            {children}
        </TextLink>
    );
}
export const VisitName = ({
    visitId,
    visitRef,
}: {
    visitId: string | null;
    visitRef: string | null;
}) => (
    <ModuleLink permission="VISITS_OPERATIONS.read" path="/visits" id={visitId}>
        {visitRef || NOT_RECORDED}
    </ModuleLink>
);
export const PatientName = ({
    patientId,
    patientName,
}: {
    patientId: string | null;
    patientName: string | null;
}) => (
    <ModuleLink permission="PATIENT_CARE.read" path="/patients" id={patientId}>
        {patientName || NOT_RECORDED}
    </ModuleLink>
);

/** The one CSV the browser makes itself: the rows of the page on screen. */
export function ExportPageButton<Row>({
    filename,
    columns,
    rows,
}: {
    filename: string;
    columns: readonly CsvColumn<Row>[];
    rows: readonly Row[];
}) {
    if (rows.length === 0) return null;
    return (
        <ExportButton
            variant="secondary"
            label="Export this page"
            onExport={() => downloadCsv(filename, columns, rows)}
        />
    );
}

/** A few rows inside a card, such as a pay band's past rates. */
export function SimpleTable({
    label,
    headers,
    rows,
    numeric = [],
}: {
    /** The table's accessible name. */
    label: string;
    headers: readonly string[];
    rows: readonly { id: string; cells: readonly React.ReactNode[] }[];
    /** Columns set at the right, counted from 0. */
    numeric?: readonly number[];
}) {
    const align = (column: number) => numeric.includes(column) && "text-right";
    return (
        <div
            role="region"
            aria-label={label}
            // A region that scrolls sideways must be reachable by keyboard.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            tabIndex={0}
            className="focus-ring-inset -mx-6 overflow-x-auto"
        >
            <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">{label}</caption>
                <thead>
                    <tr>
                        {headers.map((header, column) => (
                            <th
                                key={header}
                                scope="col"
                                className={cn(
                                    "bg-muted text-muted-foreground h-11 px-6 text-xs font-medium whitespace-nowrap",
                                    align(column),
                                )}
                            >
                                {header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(row => (
                        <tr key={row.id} className="border-border border-t">
                            {row.cells.map((cell, column) => (
                                <td
                                    key={headers[column]}
                                    className={cn(
                                        "text-foreground px-6 py-4 align-middle",
                                        align(column),
                                    )}
                                >
                                    {cell}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

type WindowProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    /** What the action is about, above the fields. */
    children?: React.ReactNode;
};

/** Asks for a required reason before an action, such as cancelling a mandate. */
export function ReasonWindow({
    open,
    onOpenChange,
    title,
    description,
    children,
    ...form
}: WindowProps & ReasonFormProps) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            description={description}
        >
            <ReasonForm {...form} onDone={() => onOpenChange(false)}>
                {children}
            </ReasonForm>
        </FormDialog>
    );
}

type ReasonFormProps = {
    label: string;
    placeholder: string;
    hint?: string;
    requiredMessage: string;
    submitLabel: string;
    destructive?: boolean;
    onSave: (reason: string) => Promise<SaveResult>;
};

function ReasonForm({
    label,
    placeholder,
    hint,
    requiredMessage,
    submitLabel,
    destructive,
    onSave,
    onDone,
    children,
}: ReasonFormProps & { onDone: () => void; children?: React.ReactNode }) {
    const formik = useReasonController({
        requiredMessage,
        onSave: async reason => {
            const result = await onSave(reason);
            if (result === "saved") onDone();
            return result;
        },
    });
    return (
        <DialogForm
            formik={formik}
            submitLabel={submitLabel}
            blocked={null}
            destructive={destructive}
        >
            {children}
            <TextareaField
                label={label}
                placeholder={placeholder}
                hint={hint}
                required
                maxLength={REASON.max}
                field={formik.getFieldProps("reason")}
                meta={formik.getFieldMeta("reason")}
            />
        </DialogForm>
    );
}

type ResultFormProps<Done extends string> = {
    /** The word for a good result, such as Processed. */
    done: { value: Done; label: string };
    /** Said under the reason, such as that the carer will see it. */
    reasonHint: string;
    onSave: (
        status: Done | "FAILED",
        failureReason?: string,
    ) => Promise<SaveResult>;
};

/** Records how a payout or a collection ended, with a reason when it failed. */
export function ResultWindow<Done extends string>({
    open,
    onOpenChange,
    title,
    description,
    children,
    ...form
}: WindowProps & ResultFormProps<Done>) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title={title}
            description={description}
        >
            <ResultForm {...form} onDone={() => onOpenChange(false)}>
                {children}
            </ResultForm>
        </FormDialog>
    );
}

function ResultForm<Done extends string>({
    done,
    reasonHint,
    onSave,
    onDone,
    children,
}: ResultFormProps<Done> & {
    onDone: () => void;
    children?: React.ReactNode;
}) {
    const formik = useResultController<Done>({
        onSave: async (status, failureReason) => {
            const result = await onSave(status, failureReason);
            if (result === "saved") onDone();
            return result;
        },
    });
    return (
        <DialogForm formik={formik} submitLabel="Record Result" blocked={null}>
            {children}
            <RadioGroupField
                label="Result"
                required
                columns={2}
                options={[done, { value: "FAILED", label: "Failed" }]}
                field={formik.getFieldProps("status")}
                meta={formik.getFieldMeta("status")}
                helpers={formik.getFieldHelpers("status")}
            />
            {formik.values.status === "FAILED" && (
                <TextareaField
                    label="Reason"
                    placeholder="Say why it failed"
                    hint={reasonHint}
                    required
                    maxLength={REASON.max}
                    field={formik.getFieldProps("reason")}
                    meta={formik.getFieldMeta("reason")}
                />
            )}
        </DialogForm>
    );
}

/**
 * Says that the last run, or new record, had no answer. Nothing can be sent
 * again until the admin ticks that they checked (AC-16, AC-22).
 */
export function RunBlock({
    run,
    title,
    tick,
    children,
}: {
    run: ReturnType<typeof useRun>;
    title: string;
    /** The words beside the tick. */
    tick: string;
    children: React.ReactNode;
}) {
    const id = React.useId();
    if (run.state !== "unanswered") return null;
    return (
        <Alert tone="warning" title={title}>
            {/* Spans: an alert's words sit inside a paragraph. */}
            <span className="flex flex-col gap-3">
                <span>{children}</span>
                <label
                    htmlFor={id}
                    className="text-foreground flex cursor-pointer items-start gap-2.5 font-medium"
                >
                    <Checkbox
                        id={id}
                        checked={run.checked}
                        onCheckedChange={run.setChecked}
                        className="mt-0.5"
                    />
                    {tick}
                </label>
            </span>
        </Alert>
    );
}

/**
 * Shown in a create form whose save had no answer. What was typed stays, and
 * the list says whether it was saved (AC-6).
 */
export function MaybeSaved({
    what,
    href,
    children,
}: {
    /** Such as "This mandate". */
    what: string;
    /** The list to check. */
    href: string;
    children?: React.ReactNode;
}) {
    return (
        <Alert tone="warning" title={`${what} may have been saved`}>
            No answer came back. <TextLink href={href}>Check the list</TextLink>{" "}
            before you try again. {children}
        </Alert>
    );
}
