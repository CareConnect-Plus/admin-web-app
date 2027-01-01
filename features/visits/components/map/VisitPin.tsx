import { Avatar } from "@/components/ui/avatar";
import type { MapPin } from "@/features/visits/types";
import {
    carerName,
    isCheckedOut,
    isLocated,
    needsAttention,
    patientName,
} from "@/features/visits/visitLabels";
import { cn } from "@/lib/utils";

export const visitPinId = (visitId: string) => `visit-pin-${visitId}`;

const PIN_PATH =
    "M20 38C20 38 6 25 6 17C6 15.1615 6.36212 13.341 7.06569 11.6424C7.76925 9.94387 8.80048 8.40052 10.1005 7.1005C11.4005 5.80048 12.9439 4.76925 14.6424 4.06569C16.341 3.36212 18.1615 3 20 3C21.8385 3 23.659 3.36212 25.3576 4.06569C27.0561 4.76925 28.5995 5.80048 29.8995 7.1005C31.1995 8.40052 32.2307 9.94387 32.9343 11.6424C33.6379 13.341 34 15.1615 34 17C34 25 20 38 20 38Z";

/** The Figma pin: green on site, blue checked out, a red dot for a concern. */
function PinShape({ visit, selected }: { visit: MapPin; selected: boolean }) {
    const concern = needsAttention(visit);
    const noGps = visit.locationSource === "PATIENT_ADDRESS";
    return (
        <svg
            width="40"
            height="40"
            viewBox="0 0 40 40"
            fill="none"
            aria-hidden="true"
            className="overflow-visible"
        >
            {selected && (
                <circle
                    cx="20"
                    cy="20"
                    r="20"
                    className={
                        concern ? "fill-danger-border" : "fill-brand-tint"
                    }
                />
            )}
            <path
                d={PIN_PATH}
                strokeWidth={noGps ? 3 : 2}
                strokeDasharray={noGps ? "2 2" : undefined}
                className={cn(
                    isCheckedOut(visit)
                        ? "fill-map-pin-out"
                        : "fill-map-pin-in",
                    noGps ? "stroke-warning" : "stroke-card",
                )}
            />
            <circle cx="20" cy="17" r="5" className="fill-card" />
            {concern && (
                <circle
                    cx="32"
                    cy="6"
                    r="6"
                    strokeWidth="2"
                    className="fill-danger stroke-card"
                />
            )}
        </svg>
    );
}

/** The carer, patient and any warning. Shared by the pins and the plain list. */
export function VisitLabel({ visit }: { visit: MapPin }) {
    return (
        <>
            <span className="flex items-center gap-2">
                <Avatar
                    name={carerName(visit)}
                    src={visit.carer?.avatarUrl ?? null}
                    size="xs"
                    decorative
                    className="size-5"
                />
                <span className="text-foreground text-sm font-medium">
                    {carerName(visit)}
                </span>
            </span>
            <span className="text-muted-foreground text-xs">
                {patientName(visit)}
            </span>
            {needsAttention(visit) && (
                <span className="text-danger text-xs font-medium">
                    Liveness concern
                </span>
            )}
            {!isLocated(visit) ? (
                <span className="text-warning text-xs font-medium">
                    Location unavailable
                </span>
            ) : (
                visit.locationSource === "PATIENT_ADDRESS" && (
                    <span className="text-warning text-xs font-medium">
                        GPS unavailable · Patient address
                    </span>
                )
            )}
        </>
    );
}

/** One visit on the map: its pin and label are a single button. */
export function VisitPin({
    visit,
    selected,
    side,
    compact,
    onSelect,
}: {
    visit: MapPin;
    selected: boolean;
    /** Above when the label would run off the map's right edge. */
    side: "right" | "above";
    /** Zoomed far out: the label shows on hover, focus and selection only. */
    compact: boolean;
    onSelect: () => void;
}) {
    return (
        <button
            type="button"
            id={visitPinId(visit.visitId)}
            aria-pressed={selected}
            onClick={onSelect}
            className="group/pin focus-ring relative block size-10 cursor-pointer rounded-full"
        >
            <PinShape visit={visit} selected={selected} />
            <span
                className={cn(
                    "bg-card border-border absolute flex flex-col items-start gap-px rounded-sm border p-2 text-left whitespace-nowrap",
                    side === "right"
                        ? "top-0 left-full ml-0.5"
                        : "right-[-30px] bottom-full mb-0.5",
                    selected && [
                        "border-2",
                        needsAttention(visit)
                            ? "border-danger"
                            : isCheckedOut(visit)
                              ? "border-map-pin-out"
                              : "border-success",
                    ],
                    compact &&
                        !selected &&
                        "opacity-0 group-hover/pin:opacity-100 group-focus-visible/pin:opacity-100",
                )}
            >
                <VisitLabel visit={visit} />
            </span>
        </button>
    );
}
