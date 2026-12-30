import * as React from "react";

/** The Figma's tall empty card: a 20px bold title and 16px text, centred. */
export function EmptyCard({
    title,
    text,
    action,
}: {
    title: string;
    text: string;
    action?: React.ReactNode;
}) {
    return (
        <section className="border-border bg-card flex min-h-148.25 flex-col items-center justify-center gap-4 rounded-md border p-6 text-center">
            <h2 className="text-foreground text-[1.25rem] leading-[normal] font-bold">
                {title}
            </h2>
            <p className="text-muted-foreground max-w-123 text-base leading-[normal]">
                {text}
            </p>
            {action}
        </section>
    );
}
