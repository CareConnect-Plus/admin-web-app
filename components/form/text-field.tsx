"use client";

import * as React from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { FieldShell } from "./field-shell";
import { visibleError, type BaseFieldProps } from "./types";

type TextFieldProps = BaseFieldProps<string> & {
    type?: "text" | "email" | "password" | "tel" | "url" | "search" | "number";
    placeholder?: string;
    autoComplete?: string;
    inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
    disabled?: boolean;
    readOnly?: boolean;
    maxLength?: number;
    /** For a key with its own job here, such as Enter adding a name. */
    onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
    /** Text or an icon inside the input, before the value. */
    prefix?: React.ReactNode;
    /** Text or an icon inside the input, after the value. */
    suffix?: React.ReactNode;
    /** Screen reader only label, for rows under column headers. */
    labelHidden?: boolean;
    /** Names to suggest while typing. Any other text is fine too. */
    suggestions?: readonly string[];
};

/**
 * A labelled text input wired to Formik. `type="password"` adds a show and
 * hide toggle in the suffix slot.
 */
function TextField({
    field,
    meta,
    label,
    hint,
    required,
    className,
    type = "text",
    prefix,
    suffix,
    disabled,
    labelHidden,
    suggestions,
    ...inputProps
}: TextFieldProps) {
    const listId = React.useId();
    const [revealed, setRevealed] = React.useState(false);
    const isPassword = type === "password";
    const error = visibleError(meta);

    const toggle = isPassword ? (
        <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground -mr-2 size-8"
            aria-label={revealed ? "Hide password" : "Show password"}
            aria-pressed={revealed}
            disabled={disabled}
            onClick={() => setRevealed(value => !value)}
        >
            {revealed ? (
                <EyeOffIcon aria-hidden="true" />
            ) : (
                <EyeIcon aria-hidden="true" />
            )}
        </Button>
    ) : null;

    const trailing = toggle ?? suffix;
    const hasAddons = Boolean(prefix || trailing);

    return (
        <FieldShell
            label={label}
            hint={hint}
            error={error}
            required={required}
            className={className}
            labelHidden={labelHidden}
        >
            {a11y => {
                const input = (
                    <Input
                        {...field}
                        {...inputProps}
                        {...a11y}
                        list={suggestions && listId}
                        value={field.value ?? ""}
                        type={isPassword && revealed ? "text" : type}
                        disabled={disabled}
                        className={cn(
                            hasAddons &&
                                "h-full flex-1 rounded-none border-0 bg-transparent px-0 shadow-none focus-visible:outline-none disabled:bg-transparent",
                        )}
                    />
                );

                if (suggestions)
                    return (
                        <>
                            {input}
                            <datalist id={listId}>
                                {suggestions.map(name => (
                                    <option key={name} value={name} />
                                ))}
                            </datalist>
                        </>
                    );
                if (!hasAddons) return input;

                // The group draws the border and the focus outline, so the
                // addons sit inside the same box as the value.
                return (
                    <div
                        data-slot="input-group"
                        data-invalid={error ? "" : undefined}
                        data-disabled={disabled ? "" : undefined}
                        className={cn(
                            "border-input bg-background flex h-10 w-full items-center gap-2 rounded-md border px-3.5 shadow-xs transition-colors",
                            "not-data-invalid:not-data-disabled:hover:border-input-hover",
                            "outline-ring not-data-invalid:has-[input:focus-visible]:border-primary has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-solid",
                            "data-invalid:border-danger",
                            "data-disabled:border-border data-disabled:bg-muted data-disabled:text-muted-foreground data-disabled:shadow-none",
                        )}
                    >
                        {prefix && (
                            <span className="text-muted-foreground flex shrink-0 items-center text-sm [&_svg]:size-4">
                                {prefix}
                            </span>
                        )}
                        {input}
                        {trailing && (
                            <span className="text-muted-foreground flex shrink-0 items-center text-sm [&_svg]:size-4">
                                {trailing}
                            </span>
                        )}
                    </div>
                );
            }}
        </FieldShell>
    );
}

export { TextField };
export type { TextFieldProps };
