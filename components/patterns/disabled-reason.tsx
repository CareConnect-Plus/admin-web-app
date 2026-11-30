"use client";

import * as React from "react";

import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type AriaDisableable = {
    ariaDisabled?: boolean;
    "aria-describedby"?: string;
};

type DisabledReasonProps = {
    /** One short line, for example "No changes yet" or "Role is in use". */
    reason: string;
    /** One Button (or any control that accepts `ariaDisabled`). */
    children: React.ReactElement<AriaDisableable>;
};

/**
 * Explains why a control cannot be used right now. The control stays
 * focusable with aria-disabled="true" (no wrapper, no extra tab stop), the
 * reason is always in the accessibility tree through aria-describedby, and a
 * tooltip shows it on hover and keyboard focus.
 *
 * Only for state based blocks ("already disbursed", "no changes yet").
 * Never for permissions: a control the admin may not use is hidden.
 */
function DisabledReason({ reason, children }: DisabledReasonProps) {
    const reasonId = React.useId();

    const control = React.cloneElement(children, {
        ariaDisabled: true,
        "aria-describedby": cn(children.props["aria-describedby"], reasonId),
    });

    return (
        <Tooltip>
            <TooltipTrigger render={control} closeOnClick={false} />
            <span id={reasonId} className="sr-only">
                {reason}
            </span>
            <TooltipContent>{reason}</TooltipContent>
        </Tooltip>
    );
}

export { DisabledReason };
