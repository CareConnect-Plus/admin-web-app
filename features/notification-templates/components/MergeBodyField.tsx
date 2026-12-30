"use client";

import * as React from "react";

import { FieldShell } from "@/components/form/field-shell";
import { visibleError, type BaseFieldProps } from "@/components/form/types";
import { Textarea } from "@/components/ui/textarea";
import { splitMergeFields } from "@/features/notification-templates/mergeFields";
import { cn } from "@/lib/utils";

/** The box and the coloured copy behind it must wrap text the same way. */
const TEXT =
    "rounded-sm border px-3 py-3.75 text-sm leading-[normal] whitespace-pre-wrap wrap-break-word [scrollbar-gutter:stable]";

/**
 * The email's body, with its merge fields in colour as the Figma draws them. A
 * textarea cannot colour part of its text, so its own text is see through and
 * a copy behind it shows the colours. Forced colours show the plain text.
 */
export function MergeBodyField({
    field,
    meta,
    label,
    hint,
    className,
    placeholder,
    maxLength,
}: BaseFieldProps<string> & { placeholder?: string; maxLength?: number }) {
    const copyRef = React.useRef<HTMLDivElement>(null);

    return (
        <FieldShell
            label={label}
            hint={hint}
            error={visibleError(meta)}
            className={className}
        >
            {a11y => (
                <div className="bg-background relative rounded-sm">
                    <div
                        ref={copyRef}
                        aria-hidden="true"
                        className={cn(
                            TEXT,
                            "text-foreground pointer-events-none absolute inset-0 overflow-hidden border-transparent forced-colors:hidden",
                        )}
                    >
                        {splitMergeFields(field.value).map((part, index) =>
                            part.isField ? (
                                <span key={index} className="text-info">
                                    {part.text}
                                </span>
                            ) : (
                                part.text
                            ),
                        )}
                        {/* Keeps the last line's height when the text ends with one. */}
                        {"\n"}
                    </div>
                    <Textarea
                        {...field}
                        {...a11y}
                        placeholder={placeholder}
                        maxLength={maxLength}
                        className={cn(
                            TEXT,
                            "caret-foreground selection:bg-primary/20 relative block h-55 bg-transparent text-transparent selection:text-transparent",
                        )}
                        onScroll={event => {
                            if (copyRef.current) {
                                copyRef.current.scrollTop =
                                    event.currentTarget.scrollTop;
                            }
                        }}
                    />
                </div>
            )}
        </FieldShell>
    );
}
