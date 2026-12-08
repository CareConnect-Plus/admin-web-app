import { SearchXIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import { StatePanel } from "./empty-state";

type NoResultsProps = {
    /** Clears the filters and returns the tab to its default. */
    onClearFilters: () => void;
    /** The action's label. Default "Clear filters". */
    clearLabel?: string;
    className?: string;
};

/** Shown instead of the empty state when filters or a non default tab hide everything. */
function NoResults({
    onClearFilters,
    clearLabel = "Clear filters",
    className,
}: NoResultsProps) {
    return (
        <StatePanel
            icon={SearchXIcon}
            title="No results match these filters"
            text="Try different filters, or clear them to see everything."
            className={className}
            action={
                <Button variant="secondary" size="sm" onClick={onClearFilters}>
                    {clearLabel}
                </Button>
            }
        />
    );
}

export { NoResults };
