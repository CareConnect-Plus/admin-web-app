"use client";

import { HourglassIcon } from "lucide-react";

import { PageHeader } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { selectPortal } from "@/features/auth/reducer/authSlice";
import { navLabelFor } from "@/features/shell/nav";
import { useAppSelector } from "@/redux/hook";

/**
 * Stands in for a section that is not built yet (spec 0004 AC-18). Each
 * feature replaces its page file with the real screen. A route that is not in
 * the sidebar passes its own `title`.
 */
export function ComingSoonPage({
    href,
    title,
}: {
    href: string;
    title?: string;
}) {
    const portal = useAppSelector(selectPortal);
    if (!portal) return null;
    const label = title ?? navLabelFor(href, portal);

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title={label} />
            <div className="bg-card border-border rounded-xl border">
                <EmptyState
                    icon={HourglassIcon}
                    title="This page is on the way"
                    text={`${label} is being built. Check back soon.`}
                />
            </div>
        </div>
    );
}
