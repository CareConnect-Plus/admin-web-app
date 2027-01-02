import { RotateCwIcon, TriangleAlertIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import { StatePanel } from "./empty-state";

type ErrorStateProps = {
    /** The query's refetch. */
    onRetry: () => void;
    /** True while a new try runs, when the panel stays during it. */
    retrying?: boolean;
    title?: string;
    text?: string;
    className?: string;
};

/** Replaces a data region when its query fails. Retry calls the query's refetch. */
function ErrorState({
    onRetry,
    retrying = false,
    title = "We could not load this list",
    text = "Something went wrong while loading. Check your connection and try again.",
    className,
}: ErrorStateProps) {
    return (
        <StatePanel
            tone="danger"
            icon={TriangleAlertIcon}
            title={title}
            text={text}
            className={className}
            action={
                <Button
                    variant="secondary"
                    size="sm"
                    loading={retrying}
                    onClick={onRetry}
                >
                    <RotateCwIcon data-icon="inline-start" aria-hidden="true" />
                    Retry
                </Button>
            }
        />
    );
}

export { ErrorState };
