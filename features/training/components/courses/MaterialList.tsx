"use client";

import * as React from "react";
import { ExternalLinkIcon } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { MaterialIcon } from "@/features/training/components/TrainingBits";
import { isHttpsLink } from "@/features/training/lib/courses";
import { MATERIAL_TYPES } from "@/features/training/trainingLabels";
import type { Material, MaterialInput } from "@/features/training/types";

/** "Video • 12 minutes", or only the kind when no time was given. */
export const materialMeta = ({
    type,
    minutes,
}: Pick<MaterialInput, "type"> & { minutes?: number | null }) =>
    [
        MATERIAL_TYPES[type],
        minutes && `${minutes} ${minutes === 1 ? "minute" : "minutes"}`,
    ]
        .filter(Boolean)
        .join(" • ");

/** A course's materials, in order: a video opens in a new tab, a reading here. */
export function MaterialList({
    materials,
}: {
    materials: readonly Material[];
}) {
    if (materials.length === 0)
        return (
            <p className="text-muted-foreground text-sm">No materials yet.</p>
        );
    return (
        <ol className="flex flex-col gap-5">
            {materials.map((material, index) => (
                <MaterialItem key={material.id ?? index} material={material} />
            ))}
        </ol>
    );
}

function MaterialItem({ material }: { material: Material }) {
    const { type, title, videoUrl, body } = material;
    const [open, setOpen] = React.useState(false);
    const bodyId = React.useId();
    return (
        <li className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
                <MaterialIcon type={type} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-foreground text-base leading-[normal] font-medium wrap-break-word">
                        {title}
                    </span>
                    <span className="text-muted-foreground text-sm leading-[normal]">
                        {materialMeta(material)}
                    </span>
                </span>
                {type === "TEXT" ? (
                    <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`${open ? "Close" : "Open"} reading, ${title}`}
                        aria-expanded={open}
                        aria-controls={open ? bodyId : undefined}
                        onClick={() => setOpen(!open)}
                    >
                        {open ? "Close reading" : "Open reading"}
                    </Button>
                ) : isHttpsLink(videoUrl) ? (
                    <a
                        href={videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open video, ${title} (opens in a new tab)`}
                        className={buttonVariants({
                            variant: "secondary",
                            size: "sm",
                        })}
                    >
                        Open video
                        <ExternalLinkIcon
                            data-icon="inline-end"
                            aria-hidden="true"
                        />
                    </a>
                ) : (
                    <span className="text-muted-foreground text-sm">
                        Link cannot be opened
                    </span>
                )}
            </div>
            {open && (
                <div
                    id={bodyId}
                    className="bg-muted text-foreground rounded-lg px-3.5 py-3 text-base wrap-break-word whitespace-pre-wrap"
                >
                    {body || "No reading text yet."}
                </div>
            )}
        </li>
    );
}
