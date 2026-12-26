"use client";

import * as React from "react";
import { differenceInMinutes } from "date-fns";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { comingSoon } from "@/features/clinical/components/ClinicalBits";
import {
    AttachIcon,
    MicIcon,
    SendIcon,
    SmileIcon,
} from "@/features/communication/components/icons";
import type { MessagePerson } from "@/features/communication/stubs/messages";
import {
    LOCALE,
    TIME_ZONE,
    formatDate,
    formatTime,
    toIsoDate,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const DAY = 24 * 60 * 60 * 1000;

/**
 * A 40px avatar with the Figma presence dot at its lower right: green when
 * online, grey when away. The dot is decorative; the status is said in words
 * beside it for screen readers.
 */
export function PersonAvatar({ person }: { person: MessagePerson }) {
    return (
        <span className="relative inline-flex h-fit shrink-0 self-start">
            <Avatar
                name={person.name}
                src={person.avatarUrl}
                size="md"
                decorative
                className="text-base"
            />
            <span
                aria-hidden="true"
                className={cn(
                    "border-border absolute right-0 bottom-0 size-2.5 rounded-full border-[1.5px]",
                    person.online ? "bg-success" : "bg-muted",
                )}
            />
            <span className="sr-only">{person.online ? "Online" : "Away"}</span>
        </span>
    );
}

/** "Thursday" within the last week, as the Figma divider, else "3 Dec 2026". */
export function dayLabel(at: string, now: Date = new Date()) {
    const days = Math.round(
        (Date.parse(toIsoDate(now)) - Date.parse(toIsoDate(at))) / DAY,
    );
    if (days >= 0 && days < 7) {
        return new Intl.DateTimeFormat(LOCALE, {
            weekday: "long",
            timeZone: TIME_ZONE,
        }).format(new Date(at));
    }
    return formatDate(at);
}

/** A message's time: "Just now" within the minute, else "14:05". */
export function messageTime(at: string, now: Date = new Date()) {
    return differenceInMinutes(now, new Date(at)) < 1
        ? "Just now"
        : formatTime(at);
}

type ComposerBoxProps = {
    id: string;
    /** The textarea's accessible name. */
    label: string;
    value: string;
    onChange: (value: string) => void;
    onBlur?: () => void;
    /** Greys the whole composer out, as when no conversation is open. */
    disabled?: boolean;
    sending?: boolean;
    error?: string;
    /** Names the send button, such as "Send message". */
    sendLabel?: string;
};

/**
 * The Figma "Message action": a white textarea with the microphone at its top
 * right, on a grey tray with Emoji, Attach and the send button. Enter sends
 * (submits the surrounding form); Shift and Enter adds a line.
 *
 * STUB: Emoji, Attach and the microphone say "coming soon" until a frame
 * designs them.
 */
export function ComposerBox({
    id,
    label,
    value,
    onChange,
    onBlur,
    disabled = false,
    sending = false,
    error,
    sendLabel = "Send message",
}: ComposerBoxProps) {
    const errorId = `${id}-error`;
    return (
        <div className="flex flex-col gap-1.5">
            <div
                className={cn(
                    "bg-muted border-border relative flex h-40 flex-col rounded-xl border",
                    disabled && "opacity-60",
                )}
            >
                <label htmlFor={id} className="sr-only">
                    {label}
                </label>
                <textarea
                    id={id}
                    value={value}
                    disabled={disabled}
                    placeholder="Write a message…"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? errorId : undefined}
                    onChange={event => onChange(event.target.value)}
                    onBlur={onBlur}
                    onKeyDown={event => {
                        if (event.key !== "Enter" || event.shiftKey) return;
                        if (event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                    }}
                    className={cn(
                        "bg-background border-input text-foreground placeholder:text-placeholder focus-ring min-h-0 w-full flex-1 resize-none rounded-xl border py-3 pr-10 pl-3.5 text-base shadow-xs transition-colors",
                        "not-aria-invalid:focus-visible:border-primary aria-invalid:border-danger",
                        "disabled:cursor-not-allowed",
                    )}
                />
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Record a voice message"
                    disabled={disabled}
                    onClick={() => comingSoon("Voice messages")}
                    className="text-placeholder absolute top-1.5 right-1.5 size-7"
                >
                    <MicIcon />
                </Button>
                <div className="flex items-center justify-between px-3 py-2">
                    <div className="flex items-center gap-3">
                        <ToolButton
                            icon={SmileIcon}
                            label="Emoji"
                            disabled={disabled}
                            onClick={() => comingSoon("Emoji")}
                        />
                        <ToolButton
                            icon={AttachIcon}
                            label="Attach"
                            disabled={disabled}
                            onClick={() => comingSoon("Attachments")}
                        />
                    </div>
                    <Button
                        type="submit"
                        variant="secondary"
                        size="icon-sm"
                        aria-label={sendLabel}
                        disabled={disabled}
                        loading={sending}
                    >
                        <SendIcon />
                    </Button>
                </div>
            </div>
            {error && (
                <p id={errorId} className="text-danger text-sm">
                    {error}
                </p>
            )}
        </div>
    );
}

/** "Emoji" or "Attach": a small icon and word under the textarea. */
function ToolButton({
    icon: Icon,
    label,
    disabled,
    onClick,
}: {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    disabled: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            disabled={disabled}
            onClick={onClick}
            className="text-muted-foreground hover:text-foreground focus-ring flex items-center gap-1 rounded-sm text-xs font-semibold transition-colors disabled:cursor-not-allowed"
        >
            <Icon className="text-placeholder" />
            {label}
        </button>
    );
}
