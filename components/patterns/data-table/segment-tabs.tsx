"use client";

import * as React from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type SegmentTab<Tab extends string> = { value: Tab; label: string };

type SegmentTabsProps<Tab extends string> = {
    /** Names the tab list, such as "Session status". */
    label: string;
    tabs: readonly SegmentTab<Tab>[];
    value: Tab;
    onValueChange: (value: Tab) => void;
    /** Shown at the right of the tab row, usually the Filters button. */
    actions?: React.ReactNode;
    /** The shared panel's content: the table. */
    children: React.ReactNode;
    className?: string;
};

/**
 * The All / Active / Inactive control above a table. An accessible tab list:
 * arrow keys move focus, Enter or Space selects (manual activation, so arrow
 * keys never fire a fetch). Every tab controls one shared panel that holds
 * the table.
 */
function SegmentTabs<Tab extends string>({
    label,
    tabs,
    value,
    onValueChange,
    actions,
    children,
    className,
}: SegmentTabsProps<Tab>) {
    const panelId = React.useId();

    return (
        <Tabs
            value={value}
            onValueChange={next => onValueChange(next as Tab)}
            className={cn("gap-5", className)}
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <TabsList
                    aria-label={label}
                    activateOnFocus={false}
                    className="h-9"
                >
                    {tabs.map(tab => (
                        <TabsTrigger
                            key={tab.value}
                            value={tab.value}
                            aria-controls={panelId}
                            className="px-3.5"
                        >
                            {tab.label}
                        </TabsTrigger>
                    ))}
                </TabsList>
                {actions && (
                    <div className="flex items-center gap-2">{actions}</div>
                )}
            </div>
            {/* One panel for every tab; its value follows the active tab. */}
            <TabsContent
                value={value}
                id={panelId}
                tabIndex={-1}
                className="outline-none"
            >
                {children}
            </TabsContent>
        </Tabs>
    );
}

export { SegmentTabs };
export type { SegmentTab, SegmentTabsProps };
