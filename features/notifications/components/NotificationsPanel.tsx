"use client";

import * as React from "react";
import Link from "next/link";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
    ArrowRightIcon,
    BellIcon,
    CalendarIcon,
    CircleAlertIcon,
    GraduationCapIcon,
    WalletIcon,
    XIcon,
    type LucideIcon,
} from "lucide-react";

import { EmptyState } from "@/components/patterns/states";
import { Button } from "@/components/ui/button";
import {
    notificationsStub,
    type AdminNotification,
    type NotificationCategory,
    type NotificationIcon,
} from "@/features/notifications/stub";
import { formatDate, formatTime, toIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Filter = "ALL" | NotificationCategory;

const FILTERS: { value: Filter; label: string }[] = [
    { value: "ALL", label: "All" },
    { value: "ALERT", label: "Alerts" },
    { value: "VISIT", label: "Visits" },
    { value: "EARNINGS", label: "Earnings" },
    { value: "SHIFT", label: "Shifts" },
    { value: "SYSTEM", label: "System" },
];

const ICONS: Record<NotificationIcon, LucideIcon> = {
    alert: CircleAlertIcon,
    calendar: CalendarIcon,
    wallet: WalletIcon,
    training: GraduationCapIcon,
};

const DAY = 24 * 60 * 60 * 1000;

/** "Today · 26 Dec 2026", "Yesterday · 25 Dec 2026", else the date. */
function dayLabel(isoDay: string, now: number) {
    const date = formatDate(`${isoDay}T12:00:00+01:00`);
    if (isoDay === toIsoDate(now)) return `Today · ${date}`;
    if (isoDay === toIsoDate(now - DAY)) return `Yesterday · ${date}`;
    return date;
}

/** Newest first, grouped by calendar day in Lagos. */
function groupByDay(items: AdminNotification[]) {
    const groups = new Map<string, AdminNotification[]>();
    const sorted = [...items].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
    );
    for (const item of sorted) {
        const day = toIsoDate(item.createdAt);
        groups.set(day, [...(groups.get(day) ?? []), item]);
    }
    return [...groups.entries()];
}

/**
 * The bell in the header and the slide out panel it opens: filter chips, then
 * notifications grouped by day. UI only: the items come from the stub until
 * feature 17 (realtime updates and admin alerts) decides how alerts arrive.
 */
export function NotificationsPanel() {
    const [open, setOpen] = React.useState(false);
    const [filter, setFilter] = React.useState<Filter>("ALL");
    const [now] = React.useState(() => Date.now());
    const [items] = React.useState(() => notificationsStub(now)); // STUB: becomes the alert feed query

    const visible =
        filter === "ALL"
            ? items
            : items.filter(item => item.category === filter);
    const unread = items.filter(item => !item.read).length;

    return (
        <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
            <DialogPrimitive.Trigger
                render={
                    <Button
                        variant="ghost"
                        size="icon-md"
                        aria-label={
                            unread > 0
                                ? `Notifications, ${unread} unread`
                                : "Notifications"
                        }
                        className="text-subtle-foreground"
                    />
                }
            >
                <BellIcon aria-hidden="true" className="size-5" />
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Backdrop
                    // Sits inside the shell drawer's dialog, so Base UI counts it as nested.
                    forceRender
                    className="bg-overlay/70 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 duration-150"
                />
                <DialogPrimitive.Popup className="border-border bg-card data-open:animate-in data-open:slide-in-from-right data-closed:animate-out data-closed:slide-out-to-right fixed inset-y-0 right-0 z-50 flex w-[531px] max-w-full flex-col overflow-hidden rounded-xl border-l shadow-xl duration-200 outline-none">
                    <div className="relative p-6 pr-14">
                        <DialogPrimitive.Title className="text-foreground text-lg font-semibold">
                            Notifications
                        </DialogPrimitive.Title>
                        <DialogPrimitive.Close
                            render={
                                <Button
                                    variant="ghost"
                                    size="icon-md"
                                    aria-label="Close notifications"
                                    className="text-muted-foreground absolute top-3 right-3"
                                />
                            }
                        >
                            <XIcon aria-hidden="true" className="size-5" />
                        </DialogPrimitive.Close>
                    </div>

                    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto pb-6">
                        <div
                            role="group"
                            aria-label="Filter notifications"
                            className="flex flex-wrap gap-2 px-6"
                        >
                            {FILTERS.map(option => {
                                const selected = option.value === filter;
                                return (
                                    <button
                                        key={option.value}
                                        type="button"
                                        aria-pressed={selected}
                                        onClick={() => setFilter(option.value)}
                                        className={cn(
                                            "focus-ring rounded-full border px-4 py-2 text-xs font-semibold transition-colors",
                                            selected
                                                ? "border-foreground bg-foreground text-primary-foreground"
                                                : "border-border bg-card text-foreground hover:bg-muted",
                                        )}
                                    >
                                        {option.label}
                                    </button>
                                );
                            })}
                        </div>

                        {visible.length === 0 ? (
                            <EmptyState
                                icon={BellIcon}
                                title="No notifications"
                                text="Nothing here yet. New ones will show up in this list."
                            />
                        ) : (
                            groupByDay(visible).map(([day, group]) => (
                                <NotificationGroup
                                    key={day}
                                    label={dayLabel(day, now)}
                                    items={group}
                                    onNavigate={() => setOpen(false)}
                                />
                            ))
                        )}
                    </div>
                </DialogPrimitive.Popup>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

function NotificationGroup({
    label,
    items,
    onNavigate,
}: {
    label: string;
    items: AdminNotification[];
    onNavigate: () => void;
}) {
    const headingId = React.useId();
    return (
        <section aria-labelledby={headingId} className="flex flex-col">
            <h3
                id={headingId}
                className="bg-muted text-muted-foreground px-6 py-2 text-sm font-semibold"
            >
                {label}
            </h3>
            <ul className="flex flex-col px-6">
                {items.map(item => (
                    <NotificationItem
                        key={item.id}
                        item={item}
                        onNavigate={onNavigate}
                    />
                ))}
            </ul>
        </section>
    );
}

function NotificationItem({
    item,
    onNavigate,
}: {
    item: AdminNotification;
    onNavigate: () => void;
}) {
    const Icon = ICONS[item.icon];
    // Items with an action carry a full message; the rest show one line.
    const detailed = Boolean(item.action);

    return (
        <li
            className={cn(
                "flex gap-3 py-4",
                detailed ? "items-start" : "items-center",
            )}
        >
            <span
                aria-hidden="true"
                className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-full",
                    item.urgent
                        ? "bg-danger-tint text-danger"
                        : "bg-neutral-tint text-foreground",
                )}
            >
                <Icon className="size-5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-foreground text-sm font-semibold">
                    {item.title}
                </p>
                <p
                    className={cn(
                        "text-muted-foreground",
                        detailed ? "text-sm" : "truncate text-xs",
                    )}
                >
                    {item.body}
                </p>
                {item.action && (
                    <Link
                        href={item.action.href}
                        onClick={onNavigate}
                        className="text-danger focus-ring inline-flex w-fit items-center gap-2 rounded-sm text-xs font-bold"
                    >
                        {item.action.label}
                        <span className="sr-only">: {item.title}</span>
                        <ArrowRightIcon aria-hidden="true" className="size-5" />
                    </Link>
                )}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
                <time
                    dateTime={item.createdAt}
                    className="text-muted-foreground text-xs font-medium"
                >
                    {formatTime(item.createdAt)}
                </time>
                {!item.read && (
                    <span className="bg-success size-2 rounded-full">
                        <span className="sr-only">Unread</span>
                    </span>
                )}
            </div>
        </li>
    );
}
