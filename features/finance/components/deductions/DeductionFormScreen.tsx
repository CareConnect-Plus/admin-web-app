"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    ChevronDownIcon,
    ChevronUpIcon,
    PlusIcon,
    Trash2Icon,
    WalletIcon,
} from "lucide-react";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import {
    PageHeader,
    SectionCard,
    type BreadcrumbItem,
} from "@/components/patterns/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { RevenueSplitPreview } from "@/features/finance/components/deductions/RevenueSplitPreview";
import {
    DEDUCTION_NAME_MAX,
    EMPTY_ENTRY,
    toRules,
    totalPercent,
    useDeductionFormController,
    type DeductionChanges,
    type DeductionEntryValues,
} from "@/features/finance/hooks/useDeductionFormController";
import type { DeductionSet } from "@/features/finance/stubs/deductions";
import { STAFF_TYPES } from "@/features/finance/stubs/payBands";
import { notify } from "@/lib/notify";

const STAFF_TYPE_OPTIONS = STAFF_TYPES.map(type => ({
    value: type,
    label: type,
}));

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Add Deduction, or Edit Deduction when `set` is given (spec 0010): the staff
 * type and effective date, the deductibles in the order they apply, and a
 * live revenue split preview. UI only: saving resolves locally.
 */
export function DeductionFormScreen({ set }: { set?: DeductionSet }) {
    const router = useRouter();
    const editing = Boolean(set);
    const backHref = set
        ? `/finance/deductions/${set.id}`
        : "/finance/deductions";

    const { formik, isLoading } = useDeductionFormController({
        set,
        onSave: async (changes: DeductionChanges) => {
            await wait(600); // STUB: becomes the create or update deduction mutation
            notify.success(
                editing ? "Deduction updated" : "Deduction added",
                `${changes.staffType} deductions are saved.`,
            );
            router.push(backHref);
        },
    });

    const entries = formik.values.entries;
    const total = totalPercent(entries);
    const overLimit = total > 100;
    const setEntries = (next: DeductionEntryValues[]) =>
        void formik.setFieldValue("entries", next);

    const move = (from: number, to: number) => {
        const next = [...entries];
        const [entry] = next.splice(from, 1);
        next.splice(to, 0, entry);
        setEntries(next);
    };

    const breadcrumb: BreadcrumbItem[] = [
        { label: "Finance", href: "/finance", icon: WalletIcon },
        { label: "Deductions", href: "/finance/deductions" },
        ...(set
            ? [
                  {
                      label: "Deduction details",
                      href: `/finance/deductions/${set.id}`,
                  },
                  { label: "Edit deduction" },
              ]
            : [{ label: "Add deduction" }]),
    ];

    const staffType = formik.values.staffType;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={editing ? "Edit Deduction" : "Add Deduction"}
                description={
                    editing
                        ? "Update deduction rates for each staff type to calculate earnings during settlement."
                        : "Set deduction rates for each staff type to calculate earnings during settlement."
                }
                breadcrumb={breadcrumb}
            />

            <Form formik={formik} className="flex flex-col gap-8">
                <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_366px]">
                    <div className="flex flex-col gap-5">
                        <SectionCard
                            title="Deductible details"
                            description="Enter the staff type and effective date"
                        >
                            <div className="flex flex-col gap-5">
                                <SelectField
                                    label="Staff Type"
                                    placeholder="Select staff type"
                                    required
                                    hint={
                                        staffType
                                            ? `Applies to all ${staffType}s, never to an individual carer.`
                                            : undefined
                                    }
                                    options={STAFF_TYPE_OPTIONS}
                                    field={formik.getFieldProps("staffType")}
                                    meta={formik.getFieldMeta("staffType")}
                                    helpers={formik.getFieldHelpers(
                                        "staffType",
                                    )}
                                />
                                <DateField
                                    label="Effective Date"
                                    required
                                    field={formik.getFieldProps(
                                        "effectiveDate",
                                    )}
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
                                <div
                                    aria-hidden="true"
                                    className="text-foreground grid grid-cols-[64px_minmax(0,1fr)_164px_44px] gap-4 text-sm"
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
                                                className="grid grid-cols-[64px_minmax(0,1fr)_164px_44px] items-start gap-4"
                                            >
                                                <SequenceControl
                                                    position={index + 1}
                                                    name={name}
                                                    canMoveUp={index > 0}
                                                    canMoveDown={
                                                        index <
                                                        entries.length - 1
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
                                                    labelHidden
                                                    required
                                                    placeholder="Enter deductible name"
                                                    maxLength={
                                                        DEDUCTION_NAME_MAX
                                                    }
                                                    field={formik.getFieldProps(
                                                        `entries.${index}.name`,
                                                    )}
                                                    meta={formik.getFieldMeta(
                                                        `entries.${index}.name`,
                                                    )}
                                                />
                                                <TextField
                                                    label={`Deductible ${index + 1} percentage`}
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
                                                                        i !==
                                                                        index,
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
                                    {overLimit
                                        ? `Total rates are ${total}%. Reduce deductions to 100% or less.`
                                        : ""}
                                </p>
                                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                                    <Button
                                        variant="link"
                                        className="font-semibold"
                                        onClick={() =>
                                            setEntries([
                                                ...entries,
                                                EMPTY_ENTRY,
                                            ])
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
                        <RevenueSplitPreview rules={toRules(entries)} />
                        <SectionCard title="Before you save">
                            <ul className="text-foreground flex flex-col gap-2 text-sm">
                                <li>Rates must total 100% or less.</li>
                                <li>
                                    Every change logs your name and timestamp.
                                </li>
                                <li className="text-subtle-foreground text-xs">
                                    The ledger shows deductions and final net
                                    earnings.
                                </li>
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
                    <SubmitButton formik={formik} loading={isLoading}>
                        {editing ? "Save Changes" : "Add Deduction"}
                    </SubmitButton>
                </div>
            </Form>
        </div>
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
