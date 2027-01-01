"use client";

import * as React from "react";
import { TriangleAlertIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { MapPin } from "@/features/visits/types";

/** How many notices show before the rest are folded away. */
const SHOWN = 3;

const noticeText = ({ carer }: MapPin) =>
    `Liveness concern: ${carer?.name ?? "A carer"} needs attention.`;

/** New liveness concerns in any area, newest first (spec 0017 AC-14). */
export function LivenessNotices({
    notices,
    onOpen,
    onDismiss,
}: {
    notices: readonly MapPin[];
    onOpen: (visit: MapPin) => void;
    onDismiss: (visitId: string) => void;
}) {
    const [showAll, setShowAll] = React.useState(false);
    const stripRef = React.useRef<HTMLDivElement>(null);
    const shown = showAll ? notices : notices.slice(0, SHOWN);
    const hiddenCount = notices.length - shown.length;
    const isEmpty = notices.length === 0;

    // The pressed button goes away, so keep the keyboard's place here.
    const keepFocus = () => stripRef.current?.focus();

    return (
        <div
            ref={stripRef}
            tabIndex={-1}
            role={isEmpty ? undefined : "region"}
            aria-label={isEmpty ? undefined : "Liveness notices"}
            className={isEmpty ? "sr-only" : "flex flex-col gap-2 outline-none"}
        >
            {/* Always here, so a screen reader reads out each one added. */}
            <div
                role="log"
                aria-label="New liveness concerns"
                className="sr-only"
            >
                {notices.map(visit => (
                    <p key={visit.visitId}>{noticeText(visit)}</p>
                ))}
            </div>
            {!isEmpty && (
                <ul className="flex flex-col gap-2">
                    {shown.map(visit => (
                        <li
                            key={visit.visitId}
                            className="border-danger-border bg-danger-tint text-foreground flex flex-wrap items-center gap-3 rounded-md border px-4 py-2 text-sm"
                        >
                            <TriangleAlertIcon
                                aria-hidden="true"
                                className="text-danger size-4 shrink-0"
                            />
                            <span
                                id={`notice-${visit.visitId}`}
                                className="min-w-0 flex-1 font-medium"
                            >
                                {noticeText(visit)}
                            </span>
                            <span className="flex gap-2">
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    aria-describedby={`notice-${visit.visitId}`}
                                    onClick={() => onOpen(visit)}
                                >
                                    Open
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-describedby={`notice-${visit.visitId}`}
                                    onClick={() => {
                                        onDismiss(visit.visitId);
                                        keepFocus();
                                    }}
                                >
                                    Dismiss
                                </Button>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {hiddenCount > 0 && (
                <Button
                    variant="link"
                    className="self-start"
                    onClick={() => {
                        setShowAll(true);
                        keepFocus();
                    }}
                >
                    {`and ${hiddenCount} more`}
                </Button>
            )}
        </div>
    );
}
