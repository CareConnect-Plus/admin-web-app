"use client";

import * as React from "react";
import { BellIcon, HeadsetIcon, SearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from "@/components/ui/popover";
import { notify } from "@/lib/notify";

/** The header search box. Nothing to search yet (spec 0004 AC-13). */
export function HeaderSearch() {
    const id = React.useId();
    return (
        <form
            role="search"
            className="relative w-full max-w-[560px] min-w-0"
            onSubmit={event => {
                event.preventDefault();
                notify.info("Search is coming soon."); // STUB: until a search spec lands
            }}
        >
            <label htmlFor={id} className="sr-only">
                Search
            </label>
            <SearchIcon
                aria-hidden="true"
                className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2"
            />
            <Input
                id={id}
                type="search"
                placeholder="Search"
                autoComplete="off"
                className="h-9 pl-10"
            />
        </form>
    );
}

/** A header icon button that opens an honest empty popover. */
function EmptyToolPopover({
    label,
    icon: Icon,
    title,
    text,
}: {
    label: string;
    icon: typeof BellIcon;
    title: string;
    text: string;
}) {
    return (
        <Popover>
            <PopoverTrigger
                render={
                    <Button
                        variant="ghost"
                        size="icon-md"
                        aria-label={label}
                        className="text-subtle-foreground"
                    />
                }
            >
                <Icon aria-hidden="true" className="size-5" />
            </PopoverTrigger>
            <PopoverContent align="end" className="items-center text-center">
                <span
                    aria-hidden="true"
                    className="bg-muted text-foreground flex size-10 items-center justify-center rounded-full"
                >
                    <Icon className="size-5" />
                </span>
                <PopoverHeader>
                    <PopoverTitle>{title}</PopoverTitle>
                    <PopoverDescription>{text}</PopoverDescription>
                </PopoverHeader>
            </PopoverContent>
        </Popover>
    );
}

/** Notifications: no feed until feature 17, so no unread dot. */
export function NotificationsButton() {
    return (
        <EmptyToolPopover
            label="Notifications"
            icon={BellIcon}
            title="No notifications yet" // STUB: until feature 17 (realtime alerts)
            text="New alerts will show up here."
        />
    );
}

/** Support: no tools until feature 32. */
export function SupportButton() {
    return (
        <EmptyToolPopover
            label="Support"
            icon={HeadsetIcon}
            title="Support" // STUB: until feature 32 (support tickets)
            text="Help and escalation tools are on the way."
        />
    );
}
