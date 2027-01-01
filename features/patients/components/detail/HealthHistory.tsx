"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { EmptyNote } from "@/features/patients/components/PatientBits";
import type { Activity } from "@/features/patients/types";
import { DetailCard } from "@/features/training/components/TrainingBits";
import { formatDateTime, humanizeEnum } from "@/lib/format";

const FIRST_ROWS = 10;

/**
 * Every change to the health profile, newest first (spec 0031 AC-21, not drawn
 * in the Figma). The API names the event, but not the record it was about.
 */
export function HealthHistory({ history }: { history: readonly Activity[] }) {
    const [all, setAll] = React.useState(false);
    const listRef = React.useRef<HTMLOListElement>(null);
    const newest = history.toSorted((a, b) => b.at.localeCompare(a.at));
    const shown = all ? newest : newest.slice(0, FIRST_ROWS);
    return (
        <DetailCard title="Health history" className="[&_h2]:font-semibold">
            {shown.length === 0 ? (
                <EmptyNote>No changes recorded yet.</EmptyNote>
            ) : (
                <ol
                    ref={listRef}
                    tabIndex={-1}
                    className="divide-border flex flex-col divide-y outline-none [&>li:not(:first-child)]:pt-4 [&>li:not(:last-child)]:pb-4"
                >
                    {shown.map(({ id, event, note, actorName, at }) => (
                        <li
                            key={id}
                            className="flex flex-col gap-1 leading-[normal]"
                        >
                            <span className="text-foreground text-base leading-[normal] font-medium">
                                {humanizeEnum(event)}
                            </span>
                            {note && (
                                <span className="text-foreground text-sm leading-[normal] wrap-break-word whitespace-pre-line">
                                    {note}
                                </span>
                            )}
                            <span className="text-muted-foreground text-sm leading-[normal]">
                                {[actorName, formatDateTime(at)]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </span>
                        </li>
                    ))}
                </ol>
            )}
            {shown.length < newest.length && (
                <Button
                    variant="secondary"
                    size="sm"
                    className="self-start font-semibold"
                    onClick={() => {
                        setAll(true);
                        listRef.current?.focus();
                    }}
                >
                    {`Show all ${newest.length}`}
                </Button>
            )}
        </DetailCard>
    );
}
