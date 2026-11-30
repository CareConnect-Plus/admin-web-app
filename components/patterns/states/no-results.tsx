import { SearchXIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import { StatePanel } from "./empty-state";

type NoResultsProps = {
    /** Clears the filters and returns the tab to its default. */
    onClearFilters: () => void;
    className?: string;
};

/** Shown instead of the empty state when filters or a non default tab hide everything. */
function NoResults({ onClearFilters, className }: NoResultsProps) {
    return (
        <StatePanel
            icon={SearchXIcon}
            title="No results match these filters"
            text="Try different filters, or clear them to see everything."
            className={className}
            action={
                <Button variant="secondary" size="sm" onClick={onClearFilters}>
                    Clear filters
                </Button>
            }
        />
    );
}

export { NoResults };
