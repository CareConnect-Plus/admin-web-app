"use client";

import { CheckIcon } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
    ACCESS_LEVELS,
    type AccessLevel,
} from "@/features/permissions/modules";
import type { MatrixValues, PermissionModule } from "@/features/roles/types";
import { cn } from "@/lib/utils";

const LEVEL_LABELS: Record<AccessLevel, string> = {
    read: "Read",
    write: "Write",
    configure: "Configure",
};

/** A ticked or empty box that is only a picture; the cell says it in words. */
function ReadOnlyBox({ granted }: { granted: boolean }) {
    return (
        <>
            <span
                aria-hidden="true"
                className={cn(
                    "inline-flex size-5 items-center justify-center rounded-sm border",
                    granted
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-background",
                )}
            >
                {granted && <CheckIcon className="size-3.5" strokeWidth={3} />}
            </span>
            <span className="sr-only">
                {granted ? "Granted" : "Not granted"}
            </span>
        </>
    );
}

type PermissionMatrixProps = {
    /** The rows, in the server's order, from `GET /roles/modules`. */
    modules: readonly PermissionModule[];
    values: MatrixValues;
    /** Names the table for screen readers. */
    label: string;
    /**
     * Makes every box a checkbox (create and edit, AC-5, AC-6). Left out, the
     * grid is read only (details, AC-11).
     */
    onToggle?: (
        moduleKey: string,
        level: AccessLevel,
        checked: boolean,
    ) => void;
    /** Marks the grid invalid, so a failed submit focuses its first box. */
    invalid?: boolean;
    /** The id of the message under the grid. */
    describedBy?: string;
};

/**
 * The Read, Write and Configure grid (spec 0007). Rows come from the module
 * list; a module missing from `values` shows unticked.
 */
export function PermissionMatrix({
    modules,
    values,
    label,
    onToggle,
    invalid,
    describedBy,
}: PermissionMatrixProps) {
    return (
        <div
            role={onToggle ? "group" : undefined}
            aria-label={onToggle ? label : undefined}
            aria-invalid={onToggle && invalid ? true : undefined}
            aria-describedby={onToggle ? describedBy : undefined}
        >
            <table className="w-full text-left">
                <caption className="sr-only">{label}</caption>
                <MatrixHead />
                <tbody>
                    {modules.map(module => {
                        const flags = values[module.key];
                        return (
                            <tr key={module.key}>
                                <th
                                    scope="row"
                                    className="text-foreground px-6 py-3 text-base font-normal"
                                >
                                    {module.label}
                                </th>
                                {ACCESS_LEVELS.map(level => (
                                    <td
                                        key={level}
                                        className="w-28 py-3 text-center"
                                    >
                                        {onToggle ? (
                                            <Checkbox
                                                aria-label={`${module.label}: ${LEVEL_LABELS[level]}`}
                                                checked={!!flags?.[level]}
                                                onCheckedChange={checked =>
                                                    onToggle(
                                                        module.key,
                                                        level,
                                                        checked,
                                                    )
                                                }
                                                className="size-5 align-middle [&_svg]:size-3.5"
                                            />
                                        ) : (
                                            <ReadOnlyBox
                                                granted={!!flags?.[level]}
                                            />
                                        )}
                                    </td>
                                ))}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

function MatrixHead() {
    return (
        <thead className="bg-muted">
            <tr>
                <th
                    scope="col"
                    className="text-foreground px-6 py-3 text-left text-sm font-medium"
                >
                    Module
                </th>
                {ACCESS_LEVELS.map(level => (
                    <th
                        key={level}
                        scope="col"
                        className="text-foreground w-28 py-3 text-center text-sm font-medium"
                    >
                        {LEVEL_LABELS[level]}
                    </th>
                ))}
            </tr>
        </thead>
    );
}

/** Skeleton rows while the module list loads (spec 0007 AC-5). */
export function PermissionMatrixSkeleton({ rows = 6 }: { rows?: number }) {
    return (
        <div aria-busy="true">
            <span className="sr-only" role="status">
                Loading permissions
            </span>
            <table className="w-full" aria-hidden="true">
                <MatrixHead />
                <tbody>
                    {Array.from({ length: rows }, (_, i) => (
                        <tr key={i}>
                            <td className="px-6 py-3.5">
                                <Skeleton className="h-4 w-40" />
                            </td>
                            {ACCESS_LEVELS.map(level => (
                                <td key={level} className="w-28 py-3.5">
                                    <Skeleton className="mx-auto size-5" />
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
