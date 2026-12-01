"use client";

import Link from "next/link";
import { ArrowRightIcon, LayoutGridIcon } from "lucide-react";

import { PageHeader } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { PORTAL_LABELS, ROLE_LABELS } from "@/features/permissions/catalog";
import { useShellNav } from "@/features/shell/hooks/useShellNav";
import { useAppSelector } from "@/redux/hook";

/**
 * The home page for every role (spec 0004 AC-17): a greeting, then a card
 * for each section this admin can open. Feature 31 (analytics) replaces it.
 */
export function HomeWelcome() {
    const user = useAppSelector(selectUser);
    const { visibleNav } = useShellNav();

    if (!user) return null;
    const sections = visibleNav.filter(entry => entry.href !== "/");

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={`Welcome, ${user.name}`}
                description={`${ROLE_LABELS[user.role]}, ${PORTAL_LABELS[user.portal]} portal`}
            />
            {sections.length === 0 ? (
                <div className="bg-card border-border rounded-xl border">
                    <EmptyState
                        icon={LayoutGridIcon}
                        title="Nothing to show yet"
                        text="Ask your administrator for access to a section."
                    />
                </div>
            ) : (
                <section
                    aria-labelledby="home-sections"
                    className="flex flex-col gap-4"
                >
                    <h2
                        id="home-sections"
                        className="text-foreground text-lg font-semibold"
                    >
                        Your sections
                    </h2>
                    <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                        {sections.map(entry => {
                            const Icon = entry.icon;
                            const pages =
                                entry.kind === "link"
                                    ? null
                                    : entry.children
                                          .map(child => child.label)
                                          .join(", ");
                            return (
                                <li key={entry.label}>
                                    <Link
                                        href={entry.href}
                                        className="group bg-card border-border hover:border-input focus-ring flex h-full items-start gap-4 rounded-xl border p-5 shadow-xs transition-colors"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="bg-brand-tint text-foreground flex size-10 shrink-0 items-center justify-center rounded-full"
                                        >
                                            <Icon className="size-5" />
                                        </span>
                                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                                            <span className="text-foreground text-base font-semibold">
                                                {entry.label}
                                            </span>
                                            {pages && (
                                                <span className="text-muted-foreground text-sm">
                                                    {pages}
                                                </span>
                                            )}
                                        </span>
                                        <ArrowRightIcon
                                            aria-hidden="true"
                                            className="text-muted-foreground group-hover:text-foreground mt-2.5 size-4 shrink-0 transition-colors"
                                        />
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}
        </div>
    );
}
