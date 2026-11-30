"use client";

import { toast, type ToastTone } from "@/components/ui/toast";

/*
 * The one way to show a toast. Success and info close after 5 seconds;
 * warning and error stay until closed. Errors are announced assertively, the
 * rest politely. Timers pause on hover and focus (Base UI does this).
 *
 * The id is built from the tone, title and body, so a second identical toast
 * while the first is visible updates it in place instead of stacking a copy.
 */

const AUTO_CLOSE_MS = 5000;

function show(tone: ToastTone, title: string, body?: string) {
    const sticky = tone === "error" || tone === "warning";
    return toast.add({
        id: `${tone}:${title}:${body ?? ""}`,
        type: tone,
        title,
        description: body,
        timeout: sticky ? 0 : AUTO_CLOSE_MS,
        priority: tone === "error" ? "high" : "low",
    });
}

export const notify = {
    success: (title: string, body?: string) => show("success", title, body),
    error: (title: string, body?: string) => show("error", title, body),
    warning: (title: string, body?: string) => show("warning", title, body),
    info: (title: string, body?: string) => show("info", title, body),
};
