import Link from "next/link";

import type { VisibleNavEntry } from "@/features/shell/nav";
import { cn } from "@/lib/utils";

type SectionTabsProps = {
    activeEntry: VisibleNavEntry | null;
    activeHref: string | null;
};

/**
 * Links to the other pages in the active section (spec 0004 AC-19). Looks
 * like the segment tabs, but it is navigation, so plain links in a `nav`,
 * never a tablist. Nothing for Settings, a plain link, or a one page section.
 */
export function SectionTabs({ activeEntry, activeHref }: SectionTabsProps) {
    if (
        !activeEntry ||
        activeEntry.kind !== "section" ||
        activeEntry.children.length < 2
    ) {
        return null;
    }

    return (
        <nav aria-label={`${activeEntry.label} pages`} className="mb-6">
            <ul className="border-border bg-muted inline-flex h-10 max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border p-0.5">
                {activeEntry.children.map(child => {
                    const active = child.href === activeHref;
                    return (
                        <li key={child.href} className="h-full">
                            <Link
                                href={child.href}
                                aria-current={active ? "page" : undefined}
                                className={cn(
                                    "focus-ring flex h-full items-center rounded-md border border-transparent px-3 text-sm font-semibold whitespace-nowrap transition-colors",
                                    active
                                        ? "border-border bg-background text-foreground shadow-xs"
                                        : "text-muted-foreground hover:text-foreground",
                                )}
                            >
                                {child.label}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
