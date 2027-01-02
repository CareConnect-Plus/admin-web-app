import * as React from "react";

import { Avatar } from "@/components/ui/avatar";

/**
 * The organisation's photo (Figma node 4647:179222). The API has no photo and
 * nothing to change one with, so this shows the initials and leaves out the
 * Figma's Delete and Update until it does (spec 0032).
 */
export function OrganizationPhotoCard({ name }: { name: string }) {
    const titleId = React.useId();

    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex flex-col gap-4 rounded-md border p-6"
        >
            <div className="flex flex-col">
                <h2
                    id={titleId}
                    className="text-foreground text-base leading-[normal] font-semibold"
                >
                    Organization photo
                </h2>
                <p className="text-muted-foreground text-sm leading-[normal]">
                    This will be displayed on your profile.
                </p>
            </div>
            <span className="relative flex shrink-0 self-start">
                <Avatar name={name} className="size-16 text-lg" />
                {/* Decorative, as on the sidebar's organisation card. */}
                <span
                    aria-hidden="true"
                    className="bg-success border-background absolute -right-px -bottom-px size-2.5 rounded-full border-[1.5px]"
                />
            </span>
        </section>
    );
}
