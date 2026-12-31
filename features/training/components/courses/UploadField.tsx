"use client";

import * as React from "react";
import { CircleCheckIcon, CircleXIcon, Trash2Icon } from "lucide-react";

import { FieldShell } from "@/components/form/field-shell";
import { visibleError, type HelperFieldProps } from "@/components/form/types";
import { Button } from "@/components/ui/button";
import { FileTypeIcon } from "@/features/training/components/TrainingBits";
import type { Upload } from "@/features/training/hooks/useCourseFormController";
import { CloudUploadSolidIcon } from "@/features/training/icons";
import { formatFileSize } from "@/features/training/trainingLabels";
import { cn } from "@/lib/utils";

type UploadFieldProps = HelperFieldProps<Upload | null> & {
    /** Lower case extensions, such as ["mp4", "mov"]. */
    formats: readonly string[];
    maxMegabytes: number;
    /** Draws the film strip icon instead of a type tag. */
    video?: boolean;
    /**
     * Draws the tall area with these words, which stays above the file's row so
     * another file can replace it. `above` sits between the label and the area.
     */
    area?: { title: string; text: string; above?: React.ReactNode };
};

const extensionOf = (name: string) =>
    name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";

const listOf = (formats: readonly string[]) =>
    formats.map(format => format.toUpperCase()).join(", ");

/**
 * The Figma drop area for one file, then its row: uploading, uploaded, or
 * failed with Try again. A wrong type or size is refused with a message.
 *
 * STUB: nothing is sent. Progress is simulated, and fails only when the
 * browser is offline, until there is an upload endpoint.
 */
export function UploadField({
    field,
    meta,
    helpers,
    label,
    className,
    formats,
    maxMegabytes,
    video = false,
    area,
}: UploadFieldProps) {
    const [refused, setRefused] = React.useState<string | null>(null);
    const [dragging, setDragging] = React.useState(false);
    const rowRef = React.useRef<HTMLDivElement>(null);
    const inputRef = React.useRef<HTMLInputElement>(null);
    const focusNext = React.useRef(false);
    const file = field.value;
    const status = file?.status;
    const progress = file?.progress;

    // STUB: becomes the upload request's own progress events.
    const advance = React.useEffectEvent(() => {
        if (!file) return;
        if (!navigator.onLine) {
            void helpers.setValue({ ...file, status: "failed" });
            return;
        }
        const next = Math.min(100, file.progress + 20);
        void helpers.setValue({
            ...file,
            progress: next,
            status: next === 100 ? "done" : "uploading",
        });
    });
    React.useEffect(() => {
        if (status !== "uploading") return;
        const timer = setTimeout(() => advance(), 150);
        return () => clearTimeout(timer);
    }, [status, progress]);

    // The control that had focus goes away when a file is added or removed.
    const hasFile = file !== null;
    React.useEffect(() => {
        if (!focusNext.current) return;
        focusNext.current = false;
        (hasFile ? rowRef.current : inputRef.current)?.focus();
    }, [hasFile]);

    const choose = (chosen: File | undefined) => {
        if (!chosen) return;
        if (!formats.includes(extensionOf(chosen.name))) {
            setRefused(`${chosen.name} is not a ${listOf(formats)} file`);
            return;
        }
        if (chosen.size > maxMegabytes * 1_000_000) {
            setRefused(`${chosen.name} is larger than ${maxMegabytes}MB`);
            return;
        }
        setRefused(null);
        focusNext.current = true;
        void helpers.setValue({
            name: chosen.name,
            sizeBytes: chosen.size,
            minutes: null,
            status: "uploading",
            progress: 0,
        });
    };

    const remove = () => {
        focusNext.current = true;
        void helpers.setValue(null);
    };

    const error = refused ?? visibleError(meta);
    const failed = status === "failed";

    return (
        <FieldShell
            label={label}
            error={error}
            className={cn("gap-2 [&>label]:leading-4.5", className)}
        >
            {(
                {
                    id,
                    "aria-describedby": describedBy,
                    "aria-invalid": invalid,
                },
                { labelId },
            ) => {
                const row = file && (
                    <div
                        ref={rowRef}
                        id={area ? undefined : id}
                        role="group"
                        tabIndex={-1}
                        aria-labelledby={labelId}
                        aria-describedby={describedBy}
                        data-invalid={invalid}
                        className={cn(
                            "border-border focus-ring relative flex items-start gap-3 rounded-xl border p-4",
                            area ? "bg-card p-2.5" : "bg-muted",
                            (failed || error) &&
                                "border-danger outline-danger outline-1 -outline-offset-2",
                        )}
                    >
                        <FileTypeIcon
                            kind={
                                video
                                    ? "VIDEO"
                                    : extensionOf(file.name).toUpperCase()
                            }
                            size={40}
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pr-6 text-sm leading-[normal]">
                            <span className="text-foreground truncate font-semibold">
                                {file.name}
                            </span>
                            <span className="text-muted-foreground flex items-center gap-2">
                                {formatFileSize(file.sizeBytes)}
                                {!failed && (
                                    <>
                                        <span
                                            aria-hidden="true"
                                            className="bg-border h-3 w-px"
                                        />
                                        <span className="flex items-center gap-1 tabular-nums">
                                            {status === "done" && (
                                                <CircleCheckIcon
                                                    aria-hidden="true"
                                                    className="text-success size-4"
                                                />
                                            )}
                                            {area && status === "done" ? (
                                                <span className="text-success">
                                                    Complete
                                                </span>
                                            ) : (
                                                `${file.progress}%`
                                            )}
                                        </span>
                                    </>
                                )}
                            </span>
                            <span role="status" className="sr-only">
                                {status === "done"
                                    ? `${file.name} uploaded`
                                    : failed
                                      ? `${file.name} failed to upload`
                                      : `Uploading ${file.name}`}
                            </span>
                            {failed && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        void helpers.setValue({
                                            ...file,
                                            status: "uploading",
                                            progress: 0,
                                        })
                                    }
                                    className="text-danger focus-ring mt-1 w-fit cursor-pointer rounded-sm font-semibold hover:underline"
                                >
                                    Try again
                                </button>
                            )}
                        </div>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove ${file.name}`}
                            onClick={remove}
                            className={cn(
                                "absolute right-1.5 size-7",
                                area
                                    ? "text-danger bottom-1.5"
                                    : "text-muted-foreground top-1.5",
                            )}
                        >
                            {area ? (
                                <CircleXIcon aria-hidden="true" />
                            ) : (
                                <Trash2Icon aria-hidden="true" />
                            )}
                        </Button>
                    </div>
                );
                const dropArea = (
                    <div
                        onDragOver={event => {
                            event.preventDefault();
                            setDragging(true);
                        }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={event => {
                            event.preventDefault();
                            setDragging(false);
                            choose(event.dataTransfer.files[0]);
                        }}
                        className={cn(
                            "border-neutral-border outline-ring relative flex items-center gap-2.5 rounded-md border border-dashed transition-colors",
                            area
                                ? "bg-card h-43.25 flex-col justify-center p-8 text-center"
                                : "bg-muted h-22.75 p-4",
                            "hover:border-input has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-solid",
                            dragging && "border-primary bg-brand-tint",
                            error && "border-danger",
                        )}
                    >
                        <span
                            className={cn(
                                "bg-card text-subtle-foreground flex shrink-0 items-center justify-center rounded-full",
                                area ? "size-16" : "size-8",
                            )}
                        >
                            <CloudUploadSolidIcon
                                className={area ? "size-8" : "size-4"}
                            />
                        </span>
                        <span
                            aria-hidden="true"
                            className="flex min-w-0 flex-col gap-1 leading-[normal]"
                        >
                            <span
                                className={cn(
                                    "text-sm leading-[normal] font-semibold",
                                    area
                                        ? "text-foreground"
                                        : "text-primary-hover",
                                )}
                            >
                                {area ? area.title : "Click or drag files here"}
                            </span>
                            <span className="text-muted-foreground text-xs leading-[normal]">
                                {area
                                    ? area.text
                                    : `Supported formats: ${listOf(formats)} · Max file size: ${maxMegabytes}MB`}
                            </span>
                        </span>
                        {/* Covers the area, so a click anywhere opens the picker. */}
                        <input
                            ref={inputRef}
                            id={id}
                            type="file"
                            title=""
                            aria-label={`${label}: ${listOf(formats)}, up to ${maxMegabytes}MB`}
                            aria-describedby={describedBy}
                            aria-invalid={invalid}
                            accept={formats.map(f => `.${f}`).join(",")}
                            onChange={event => {
                                choose(event.target.files?.[0]);
                                // So the same file can be picked again.
                                event.target.value = "";
                            }}
                            onBlur={() => void helpers.setTouched(true)}
                            className="absolute inset-0 cursor-pointer opacity-0"
                        />
                    </div>
                );
                if (!area) return row ?? dropArea;
                return (
                    <div className="flex flex-col gap-4">
                        {area.above}
                        {dropArea}
                        {row}
                    </div>
                );
            }}
        </FieldShell>
    );
}
