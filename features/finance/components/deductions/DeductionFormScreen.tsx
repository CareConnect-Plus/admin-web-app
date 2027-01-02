"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ChevronDownIcon,
    ChevronUpIcon,
    PlusIcon,
    Trash2Icon,
} from "lucide-react";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { ClashDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { PageHeader, SectionCard } from "@/components/patterns/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { TextLink } from "@/features/clinical/components/ClinicalBits";
import { financeApi } from "@/features/finance/api/financeApi";
import {
    askAgain,
    financeMutations,
    showRecord,
} from "@/features/finance/api/financeQueries";
import { RecordsOnlyNotice } from "@/features/finance/components/deductions/RecordsOnlyNotice";
import { RevenueSplitPreview } from "@/features/finance/components/deductions/RevenueSplitPreview";
import {
    RunBlock,
    financeBreadcrumb,
} from "@/features/finance/components/FinanceKit";
import {
    EMPTY_ENTRY,
    tooHighText,
    totalPercent,
    useDeductionFormController,
    validEntries,
    type DeductionEntryValues,
} from "@/features/finance/hooks/useDeductionFormController";
import { useRun } from "@/features/finance/hooks/useRun";
import { useStaffTypeChoices } from "@/features/finance/hooks/useStaffTypeChoices";
import { refusedBy } from "@/features/finance/lib/act";
import { todayInLagos } from "@/features/finance/lib/days";
import { sameDeduction } from "@/features/finance/lib/deductions";
import { DEDUCTION_NAME_MAX } from "@/features/finance/rules";
import type { DeductionDetail, DeductionInput } from "@/features/finance/types";
import { useClash } from "@/hooks/useClash";
import { notify } from "@/lib/notify";
import { checkClash, sendOnce, type SaveResult } from "@/lib/saving";

const LIST = { label: "Deductions", href: "/finance/deductions" };
const REFUSALS = {
    PERCENT_TOO_HIGH:
        "The total is above 100%. Reduce deductions to 100% or less.",
};

/** Add Deduction (spec 0010 AC-25). */
export function AddDeductionScreen() {
    const router = useRouter();
    const queryClient = useQueryClient();
    const adding = useMutation(financeMutations.createDeduction(queryClient));
    const run = useRun("deduction");
    const save = async (input: DeductionInput) => {
        if (run.blocked) return "kept"; // Enter in the form gets here too.
        const result = await run.send(
            () => refusedBy(REFUSALS, () => adding.mutateAsync(input)),
            () => askAgain(queryClient, "deductions"),
        );
        if (result === "saved") {
            notify.success("Deduction added", "The deductions are saved.");
            router.push(LIST.href);
        }
        return result;
    };
    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Add Deduction"
                description="Record the deduction rates for a staff type."
                breadcrumb={financeBreadcrumb(LIST, "Add deduction")}
            />
            <RecordsOnlyNotice />
            <RunBlock
                run={run}
                title="The last deduction set may have been saved"
                tick="I checked the list and want to save this one"
            >
                No answer came back.{" "}
                <TextLink href={LIST.href}>Check the list</TextLink> before you
                save another.
            </RunBlock>
            <DeductionForm
                onSave={save}
                backHref={LIST.href}
                submitLabel="Add Deduction"
                blocked={run.blocked}
            />
        </div>
    );
}

/** The form of Edit Deduction. Asks first after someone else's change. */
export function EditDeductionForm({
    id,
    opened,
    onReload,
}: {
    id: string;
    opened: DeductionDetail;
    /** Starts the form again from the newest values. */
    onReload: (newest: DeductionDetail) => void;
}) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const clash = useClash();
    const updating = useMutation(
        financeMutations.updateDeduction(queryClient, id),
    );
    const path = `${LIST.href}/${encodeURIComponent(id)}`;
    const save = async (input: DeductionInput): Promise<SaveResult> => {
        const newest = await checkClash({
            read: () => financeApi.deduction(id),
            found: now =>
                now.deduction.status === "ARCHIVED"
                    ? "reload"
                    : sameDeduction(now, opened)
                      ? "none"
                      : "ask",
            ask: clash.ask,
            reload: now => {
                void showRecord(queryClient, "deductions", id, now);
                onReload(now);
            },
        });
        if (!newest) return "kept";
        const result = await sendOnce(
            () => refusedBy(REFUSALS, () => updating.mutateAsync(input)),
            () => askAgain(queryClient, "deductions"),
            { money: true },
        );
        if (result === "saved") {
            notify.success("Deduction updated", "The deductions are saved.");
            router.push(path);
        }
        return result;
    };
    return (
        <>
            <DeductionForm
                opened={opened}
                onSave={save}
                backHref={path}
                submitLabel="Save Changes"
                blocked={null}
            />
            <ClashDialog {...clash.dialog} />
        </>
    );
}

/**
 * The staff type and start day, the deductibles in the order they apply, and
 * the API's preview of them.
 */
function DeductionForm({
    opened,
    onSave,
    backHref,
    submitLabel,
    blocked,
}: {
    opened?: DeductionDetail;
    onSave: (input: DeductionInput) => Promise<SaveResult | "lost">;
    backHref: string;
    submitLabel: string;
    /** Why it cannot be saved yet, or null. */
    blocked: string | null;
}) {
    const formik = useDeductionFormController({ opened, onSave });
    const saved = opened?.deduction;
    const staffTypes = useStaffTypeChoices(
        saved?.staffTypeId
            ? [{ id: saved.staffTypeId, name: saved.staffTypeName ?? "" }]
            : [],
    );

    const entries = formik.values.entries;
    const total = totalPercent(entries);
    // What the server said about the entries as a whole.
    const refused = formik.errors.entries;
    const problem =
        total > 100
            ? tooHighText(total)
            : typeof refused === "string" && formik.submitCount > 0
              ? refused
              : "";
    const setEntries = (next: DeductionEntryValues[]) =>
        void formik.setFieldValue("entries", next);

    const move = (from: number, to: number) => {
        const next = [...entries];
        const [entry] = next.splice(from, 1);
        next.splice(to, 0, entry);
        setEntries(next);
    };
    const staffType = staffTypes.options.find(
        ({ value }) => value === formik.values.staffTypeId,
    )?.label;
    const submit = <SubmitButton formik={formik}>{submitLabel}</SubmitButton>;

    return (
        <Form formik={formik} className="flex flex-col gap-8">
            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_366px]">
                <div className="flex flex-col gap-5">
                    <SectionCard
                        title="Deductible details"
                        description="Enter the staff type and effective date"
                    >
                        <div className="flex flex-col gap-5">
                            <SelectField
                                label="Staff Type"
                                placeholder={
                                    staffTypes.isPending
                                        ? "Loading staff types…"
                                        : "Select staff type"
                                }
                                required
                                hint={
                                    staffTypes.hint ??
                                    (staffType
                                        ? `For every ${staffType}, never one carer.`
                                        : undefined)
                                }
                                options={staffTypes.options}
                                field={formik.getFieldProps("staffTypeId")}
                                meta={formik.getFieldMeta("staffTypeId")}
                                helpers={formik.getFieldHelpers("staffTypeId")}
                            />
                            <DateField
                                label="Effective Date"
                                required
                                minDate={todayInLagos()}
                                field={formik.getFieldProps("effectiveDate")}
                                meta={formik.getFieldMeta("effectiveDate")}
                                helpers={formik.getFieldHelpers(
                                    "effectiveDate",
                                )}
                            />
                        </div>
                    </SectionCard>

                    <SectionCard
                        title="Deductible entries"
                        description="Applied top to bottom, each to the remaining balance."
                    >
                        <div className="flex flex-col gap-3">
                            {/* On a phone the percentage sits under the name. */}
                            <p
                                aria-hidden="true"
                                className="text-foreground text-sm sm:hidden"
                            >
                                Deductible name and percentage
                                <span className="text-danger ml-0.5">*</span>
                            </p>
                            <div
                                aria-hidden="true"
                                className="text-foreground hidden grid-cols-[64px_minmax(0,1fr)_164px_44px] gap-4 text-sm sm:grid"
                            >
                                <span>Sequence</span>
                                <span>
                                    Deductible name
                                    <span className="text-danger ml-0.5">
                                        *
                                    </span>
                                </span>
                                <span className="whitespace-nowrap">
                                    Deductible percentage
                                </span>
                            </div>
                            <ol className="flex flex-col gap-4">
                                {entries.map((entry, index) => {
                                    const name =
                                        entry.name.trim() ||
                                        `deductible ${index + 1}`;
                                    return (
                                        <li
                                            key={index}
                                            className="grid grid-cols-[64px_minmax(0,1fr)_44px] items-start gap-4 sm:grid-cols-[64px_minmax(0,1fr)_164px_44px]"
                                        >
                                            <SequenceControl
                                                position={index + 1}
                                                name={name}
                                                canMoveUp={index > 0}
                                                canMoveDown={
                                                    index < entries.length - 1
                                                }
                                                onMoveUp={() =>
                                                    move(index, index - 1)
                                                }
                                                onMoveDown={() =>
                                                    move(index, index + 1)
                                                }
                                            />
                                            <TextField
                                                label={`Deductible ${index + 1} name`}
                                                className="col-span-2 sm:col-span-1"
                                                labelHidden
                                                required
                                                placeholder="Enter deductible name"
                                                maxLength={DEDUCTION_NAME_MAX}
                                                field={formik.getFieldProps(
                                                    `entries.${index}.name`,
                                                )}
                                                meta={formik.getFieldMeta(
                                                    `entries.${index}.name`,
                                                )}
                                            />
                                            <TextField
                                                label={`Deductible ${index + 1} percentage`}
                                                className="col-start-2 sm:col-start-auto"
                                                labelHidden
                                                required
                                                placeholder="Enter percentage"
                                                inputMode="decimal"
                                                field={formik.getFieldProps(
                                                    `entries.${index}.percent`,
                                                )}
                                                meta={formik.getFieldMeta(
                                                    `entries.${index}.percent`,
                                                )}
                                            />
                                            {entries.length > 1 ? (
                                                <Button
                                                    variant="destructive-outline"
                                                    size="icon-md"
                                                    aria-label={`Remove ${name}`}
                                                    onClick={() =>
                                                        setEntries(
                                                            entries.filter(
                                                                (_e, i) =>
                                                                    i !== index,
                                                            ),
                                                        )
                                                    }
                                                >
                                                    <Trash2Icon aria-hidden="true" />
                                                </Button>
                                            ) : (
                                                <span />
                                            )}
                                        </li>
                                    );
                                })}
                            </ol>
                            <p
                                aria-live="polite"
                                className="text-danger text-xs empty:hidden"
                            >
                                {problem}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                                <Button
                                    variant="link"
                                    className="font-semibold"
                                    onClick={() =>
                                        setEntries([...entries, EMPTY_ENTRY])
                                    }
                                >
                                    <PlusIcon
                                        data-icon="inline-start"
                                        aria-hidden="true"
                                        className="size-5"
                                    />
                                    Add deductible
                                </Button>
                                <span className="text-subtle-foreground text-sm tabular-nums">
                                    {`Total rates: ${total}% / 100%`}
                                </span>
                            </div>
                        </div>
                    </SectionCard>
                </div>

                <div className="flex flex-col gap-5">
                    <RevenueSplitPreview entries={validEntries(entries)} />
                    <SectionCard title="Before you save">
                        <ul className="text-foreground flex flex-col gap-2 text-sm">
                            <li>Rates must total 100% or less.</li>
                            <li>Every change logs your name and timestamp.</li>
                        </ul>
                    </SectionCard>
                </div>
            </div>

            <div className="flex justify-end gap-3">
                <Link
                    href={backHref}
                    className={buttonVariants({ variant: "secondary" })}
                >
                    Cancel
                </Link>
                {blocked ? (
                    <DisabledReason reason={blocked}>{submit}</DisabledReason>
                ) : (
                    submit
                )}
            </div>
        </Form>
    );
}

/** The entry's position, with buttons that move it up or down the order. */
function SequenceControl({
    position,
    name,
    canMoveUp,
    canMoveDown,
    onMoveUp,
    onMoveDown,
}: {
    position: number;
    name: string;
    canMoveUp: boolean;
    canMoveDown: boolean;
    onMoveUp: () => void;
    onMoveDown: () => void;
}) {
    return (
        <div className="border-input bg-background flex h-10 items-center justify-between rounded-md border pr-1 pl-3 shadow-xs">
            <span className="text-foreground text-sm tabular-nums">
                {position}
                <span className="sr-only">{` of the order: ${name}`}</span>
            </span>
            <span className="flex flex-col">
                <button
                    type="button"
                    aria-label={`Move ${name} up`}
                    disabled={!canMoveUp}
                    onClick={onMoveUp}
                    className="text-subtle-foreground hover:text-foreground focus-ring disabled:text-disabled-foreground rounded-sm disabled:cursor-not-allowed"
                >
                    <ChevronUpIcon aria-hidden="true" className="size-4" />
                </button>
                <button
                    type="button"
                    aria-label={`Move ${name} down`}
                    disabled={!canMoveDown}
                    onClick={onMoveDown}
                    className="text-subtle-foreground hover:text-foreground focus-ring disabled:text-disabled-foreground rounded-sm disabled:cursor-not-allowed"
                >
                    <ChevronDownIcon aria-hidden="true" className="size-4" />
                </button>
            </span>
        </div>
    );
}
