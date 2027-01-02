"use client";

import * as React from "react";
import {
    ArrowDownIcon,
    ArrowUpIcon,
    PencilIcon,
    PlusIcon,
    Trash2Icon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { materialMeta } from "@/features/training/components/courses/MaterialList";
import { MaterialIcon } from "@/features/training/components/TrainingBits";
import type { MaterialRow } from "@/features/training/lib/courses";

/**
 * The course's materials in the order carers see them (spec 0030 AC-3). A move
 * keeps focus on its button and announces the new place.
 */
export function MaterialsField({
    materials,
    error,
    addRef,
    onChange,
    onEdit,
}: {
    materials: readonly MaterialRow[];
    error?: string;
    /** The Add button, which takes focus when a row goes. */
    addRef: React.RefObject<HTMLButtonElement | null>;
    onChange: (materials: MaterialRow[]) => void;
    onEdit: (material: MaterialRow | "new") => void;
}) {
    const baseId = React.useId();
    const errorId = `${baseId}-error`;
    const [moved, setMoved] = React.useState<{
        buttonId: string;
        text: string;
    } | null>(null);

    // Moving a row in the page takes focus off its button, so put it back.
    React.useEffect(() => {
        if (moved) document.getElementById(moved.buttonId)?.focus();
    }, [moved]);

    const move = (index: number, by: -1 | 1) => {
        const next = [...materials];
        const [material] = next.splice(index, 1);
        next.splice(index + by, 0, material);
        onChange(next);
        setMoved({
            buttonId: `${baseId}-${material.key}-${by}`,
            text: `${material.title} is now ${index + by + 1} of ${materials.length}`,
        });
    };

    return (
        <div
            role="group"
            aria-label="Course materials"
            data-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="flex flex-col gap-4"
        >
            {materials.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                    Add the videos and reading in the order carers should take
                    them.
                </p>
            ) : (
                <ol className="flex flex-col gap-3">
                    {materials.map((material, index) => (
                        <li
                            key={material.key}
                            className="border-border flex flex-wrap items-center gap-3 rounded-md border p-3"
                        >
                            <MaterialIcon type={material.type} />
                            <span className="flex min-w-32 flex-1 flex-col gap-1">
                                <span className="text-foreground text-sm font-medium wrap-break-word">
                                    {material.title}
                                </span>
                                <span className="text-muted-foreground text-sm">
                                    {materialMeta(material)}
                                </span>
                            </span>
                            <span className="flex items-center">
                                {([-1, 1] as const).map(by => {
                                    const Icon =
                                        by === -1 ? ArrowUpIcon : ArrowDownIcon;
                                    return (
                                        <Button
                                            key={by}
                                            id={`${baseId}-${material.key}-${by}`}
                                            variant="ghost"
                                            size="icon-sm"
                                            aria-label={`Move ${material.title} ${by === -1 ? "up" : "down"}`}
                                            ariaDisabled={
                                                index + by < 0 ||
                                                index + by >= materials.length
                                            }
                                            onClick={() => move(index, by)}
                                        >
                                            <Icon aria-hidden="true" />
                                        </Button>
                                    );
                                })}
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Edit ${material.title}`}
                                    onClick={() => onEdit(material)}
                                >
                                    <PencilIcon aria-hidden="true" />
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Remove ${material.title}`}
                                    onClick={() => {
                                        onChange(
                                            materials.filter(
                                                ({ key }) =>
                                                    key !== material.key,
                                            ),
                                        );
                                        addRef.current?.focus();
                                    }}
                                >
                                    <Trash2Icon aria-hidden="true" />
                                </Button>
                            </span>
                        </li>
                    ))}
                </ol>
            )}
            <p role="status" className="sr-only">
                {moved?.text}
            </p>
            <div className="flex flex-col items-end gap-1">
                <Button
                    ref={addRef}
                    variant="secondary"
                    size="sm"
                    className="px-3 font-semibold"
                    onClick={() => onEdit("new")}
                >
                    <PlusIcon aria-hidden="true" className="size-5" />
                    Add material
                </Button>
                {error && (
                    <p id={errorId} className="text-danger text-sm">
                        {error}
                    </p>
                )}
            </div>
        </div>
    );
}
