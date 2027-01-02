"use client";

import { PlusIcon, XIcon } from "lucide-react";

import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import type { useStaffTypeController } from "@/features/staff/hooks/useStaffTypeController";
import { LIMITS } from "@/lib/limits";

/**
 * The competencies a staff type requires: type a name and add it, with names
 * from your other staff types suggested. One still in the box is saved too.
 */
export function CompetenciesField({
    form,
}: {
    form: ReturnType<typeof useStaffTypeController>;
}) {
    const { formik, suggestions, addCompetency, removeCompetency } = form;
    const { competencies, draft } = formik.values;
    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
                <TextField
                    label="Required Competencies"
                    placeholder="e.g. First Aid Certification"
                    hint="Type a name, then choose Add."
                    className="min-w-0 flex-1"
                    autoComplete="off"
                    maxLength={LIMITS.competency.title}
                    suggestions={suggestions}
                    onKeyDown={event => {
                        // Enter adds the name. It must not send the form.
                        if (event.key !== "Enter") return;
                        event.preventDefault();
                        addCompetency();
                    }}
                    field={formik.getFieldProps("draft")}
                    meta={formik.getFieldMeta("draft")}
                />
                <Button
                    variant="secondary"
                    // Lines up with the box, below its label.
                    className="mt-6.5"
                    ariaDisabled={!draft.trim()}
                    onClick={addCompetency}
                >
                    <PlusIcon data-icon="inline-start" aria-hidden="true" />
                    Add
                </Button>
            </div>
            {competencies.length > 0 && (
                <ul
                    aria-label="Chosen competencies"
                    className="flex flex-wrap gap-2"
                >
                    {competencies.map(name => (
                        <li
                            key={name}
                            className="bg-neutral-tint text-neutral flex max-w-full items-center gap-1 rounded-sm py-1 pr-1 pl-2.5 text-sm font-medium"
                        >
                            <span className="min-w-0 wrap-anywhere">
                                {name}
                            </span>
                            <button
                                type="button"
                                aria-label={`Remove ${name}`}
                                className="focus-ring flex size-6 shrink-0 items-center justify-center rounded-sm"
                                onClick={() => removeCompetency(name)}
                            >
                                <XIcon aria-hidden="true" className="size-4" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
