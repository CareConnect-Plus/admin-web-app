"use client";

import * as React from "react";
import { useFormik, type FormikProps, type FormikValues } from "formik";
import { ListFilterIcon } from "lucide-react";

import { Form } from "@/components/form/form";
import { Button } from "@/components/ui/button";
import {
    Popover,
    PopoverContent,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from "@/components/ui/popover";

type FiltersPopoverProps<Values extends FormikValues> = {
    /** The filters as they are in the URL now (`params.filters`). */
    values: Values;
    /** The filters when off (`params.defaultFilters`). */
    defaults: Values;
    /** `params.activeFilterCount`: each filter counts once, whatever its value. */
    activeCount: number;
    /** Writes the values to the URL (`params.setFilters`). */
    onApply: (values: Values) => void;
    /** The fields, wired to the form: `formik => <SelectField ... />`. */
    children: (formik: FormikProps<Values>) => React.ReactNode;
    title?: string;
};

/**
 * The Filters button and its popover. Each time it opens, a small Formik form
 * is seeded from the URL. Apply writes the values to the URL; Reset restores
 * the defaults and applies them at once. Escape closes the popover (or only
 * an open select or calendar inside it) and focus returns to the button.
 */
function FiltersPopover<Values extends FormikValues>({
    values,
    defaults,
    activeCount,
    onApply,
    children,
    title = "Filter results",
}: FiltersPopoverProps<Values>) {
    const [open, setOpen] = React.useState(false);

    const apply = (next: Values) => {
        onApply(next);
        setOpen(false);
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button variant="secondary" size="sm">
                        <ListFilterIcon
                            data-icon="inline-start"
                            aria-hidden="true"
                        />
                        Filters
                        {activeCount > 0 && (
                            <span className="bg-primary text-primary-foreground inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-semibold">
                                <span className="sr-only">, </span>
                                {activeCount}
                                <span className="sr-only"> active</span>
                            </span>
                        )}
                    </Button>
                }
            />
            <PopoverContent align="end" className="w-80">
                <PopoverHeader>
                    <PopoverTitle className="text-base">{title}</PopoverTitle>
                </PopoverHeader>
                <FiltersForm
                    values={values}
                    defaults={defaults}
                    onApply={apply}
                >
                    {children}
                </FiltersForm>
            </PopoverContent>
        </Popover>
    );
}

/** Mounted on each open, so it always starts from the URL values. */
function FiltersForm<Values extends FormikValues>({
    values,
    defaults,
    onApply,
    children,
}: {
    values: Values;
    defaults: Values;
    onApply: (values: Values) => void;
    children: (formik: FormikProps<Values>) => React.ReactNode;
}) {
    const formik = useFormik<Values>({
        initialValues: values,
        onSubmit: next => onApply(next),
    });

    return (
        <Form formik={formik} aria-label="Filters" className="gap-4">
            {children(formik)}
            <div className="border-border -mx-4 mt-1 flex justify-end gap-2 border-t px-4 pt-4">
                <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => onApply(defaults)}
                >
                    Reset
                </Button>
                <Button type="submit" size="sm">
                    Apply
                </Button>
            </div>
        </Form>
    );
}

export { FiltersPopover };
export type { FiltersPopoverProps };
