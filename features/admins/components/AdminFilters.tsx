"use client";

import * as React from "react";
import { useFormik } from "formik";
import { ListFilterIcon, XIcon } from "lucide-react";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button } from "@/components/ui/button";
import {
    Popover,
    PopoverContent,
    PopoverTitle,
    PopoverTrigger,
} from "@/components/ui/popover";
import { ADMIN_ROLES_STUB } from "@/features/admins/stubs/admins";
import type { Portal } from "@/lib/api/types";

export type AdminFilterValues = {
    /** ISO days, both ends included. Either can stand alone. */
    from: string | null;
    to: string | null;
    roles: string[];
};

const OFF: AdminFilterValues = { from: null, to: null, roles: [] };

/** The Figma's 38px boxes with a 6px radius, 4px under the label. */
const DATE_CLASS =
    "min-w-0 flex-1 gap-1 [&>label]:text-muted-foreground [&>label]:leading-4.5 [&>button]:h-9.5 [&>button]:rounded-sm [&>button]:px-2.75";

/**
 * The Filters button and pane (Figma nodes 4636:150404 platform, 4642:173354 tenant): a date added range
 * and roles. The form starts from the URL each time it opens. Clear turns
 * every filter off at once.
 */
export function AdminFilters({
    portal,
    values,
    onApply,
}: {
    /** Whose roles to offer. */
    portal: Portal;
    values: AdminFilterValues;
    onApply: (values: AdminFilterValues) => void;
}) {
    const [open, setOpen] = React.useState(false);
    // The two dates are one range, so they count once.
    const active =
        (values.from || values.to ? 1 : 0) + (values.roles.length > 0 ? 1 : 0);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button
                        variant="secondary"
                        size="sm"
                        className="gap-2 px-2.75 font-semibold"
                    >
                        <ListFilterIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                            className="size-5"
                        />
                        Filters
                        {active > 0 && (
                            <span className="bg-primary text-primary-foreground inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold">
                                <span className="sr-only">, </span>
                                {active}
                                <span className="sr-only"> active</span>
                            </span>
                        )}
                    </Button>
                }
            />
            <PopoverContent
                align="end"
                className="w-98 max-w-[calc(100vw-2rem)] gap-0 p-0"
            >
                <div className="border-border flex items-center justify-between border-b px-4.75 py-4">
                    <PopoverTitle className="text-xl leading-[normal]">
                        Filters
                    </PopoverTitle>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Close filters"
                        className="size-8"
                        onClick={() => setOpen(false)}
                    >
                        <XIcon aria-hidden="true" className="size-5" />
                    </Button>
                </div>
                <FiltersForm
                    portal={portal}
                    values={values}
                    onApply={next => {
                        onApply(next);
                        setOpen(false);
                    }}
                />
            </PopoverContent>
        </Popover>
    );
}

/** Mounted on each open, so it always starts from the URL values. */
function FiltersForm({
    portal,
    values,
    onApply,
}: {
    portal: Portal;
    values: AdminFilterValues;
    onApply: (values: AdminFilterValues) => void;
}) {
    const formik = useFormik<AdminFilterValues>({
        initialValues: values,
        onSubmit: next => onApply(next),
    });
    const headingId = React.useId();
    const apply = (
        <Button type="submit" size="sm" className="px-4 font-semibold">
            Apply Filter
        </Button>
    );

    return (
        <Form formik={formik} aria-label="Filters" className="gap-0">
            <div className="flex flex-col gap-4.25 px-4.75 py-4.25">
                <div
                    role="group"
                    aria-labelledby={headingId}
                    className="flex flex-col gap-1.75"
                >
                    <p
                        id={headingId}
                        className="text-foreground text-sm leading-4.5 font-semibold"
                    >
                        Date added range
                    </p>
                    <div className="flex gap-3">
                        <DateField
                            label="Start date"
                            maxDate={formik.values.to ?? undefined}
                            className={DATE_CLASS}
                            field={formik.getFieldProps("from")}
                            meta={formik.getFieldMeta("from")}
                            helpers={formik.getFieldHelpers("from")}
                        />
                        <DateField
                            label="End date"
                            minDate={formik.values.from ?? undefined}
                            className={DATE_CLASS}
                            field={formik.getFieldProps("to")}
                            meta={formik.getFieldMeta("to")}
                            helpers={formik.getFieldHelpers("to")}
                        />
                    </div>
                </div>
                <CheckboxGroupField
                    label="Roles"
                    columns={2}
                    options={ADMIN_ROLES_STUB[portal].map(({ id, name }) => ({
                        value: id,
                        label: name,
                    }))} // STUB: becomes the portal's roles
                    className="gap-1.75 [&_[role=checkbox]]:size-4.5 [&_[role=group]]:gap-x-3 [&_[role=group]]:gap-y-1.75 [&_[role=group]]:pt-0 [&_[role=group]>label]:h-6 [&_[role=group]>label]:gap-3 [&>label]:leading-4.5 [&>label]:font-semibold"
                    field={formik.getFieldProps("roles")}
                    meta={formik.getFieldMeta("roles")}
                    helpers={formik.getFieldHelpers("roles")}
                />
            </div>
            <div className="border-border flex items-center justify-between border-t px-4.75 py-3.5">
                <Button
                    variant="secondary"
                    size="sm"
                    className="px-3.75 font-semibold"
                    onClick={() => onApply(OFF)}
                >
                    Clear
                </Button>
                {formik.dirty ? (
                    apply
                ) : (
                    <DisabledReason reason="No changes yet">
                        {apply}
                    </DisabledReason>
                )}
            </div>
        </Form>
    );
}
