"use client";

import * as React from "react";
import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Initials for an avatar with no image (spec 0007): the first letters of the
 * first two words of the name, upper case. A blank name gives "?".
 */
function avatarInitials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return "?";
    return words
        .slice(0, 2)
        .map(word => word[0])
        .join("")
        .toUpperCase();
}

const avatarVariants = cva(
    "border-border bg-muted text-muted-foreground relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border font-semibold select-none",
    {
        variants: {
            size: {
                xs: "size-6 text-xs",
                sm: "size-8 text-xs",
                md: "size-10 text-sm",
            },
        },
        defaultVariants: { size: "sm" },
    },
);

type AvatarProps = VariantProps<typeof avatarVariants> & {
    /** The person's full name: the image's alt text and the initials. */
    name: string;
    /** The image, when there is one. Initials show while it loads or if it fails. */
    src?: string | null;
    /**
     * Hide from assistive tech, because the name is already said nearby (a
     * list row, or the stack's own label).
     */
    decorative?: boolean;
    className?: string;
};

/** A round avatar: the person's image, falling back to their initials. */
function Avatar({
    name,
    src,
    size,
    decorative = false,
    className,
}: AvatarProps) {
    return (
        <AvatarPrimitive.Root
            data-slot="avatar"
            aria-hidden={decorative || undefined}
            className={cn(avatarVariants({ size }), className)}
        >
            {src && (
                <AvatarPrimitive.Image
                    src={src}
                    alt={decorative ? "" : name}
                    className="size-full object-cover"
                />
            )}
            <AvatarPrimitive.Fallback>
                {decorative ? (
                    avatarInitials(name)
                ) : (
                    <>
                        <span aria-hidden="true">{avatarInitials(name)}</span>
                        <span className="sr-only">{name}</span>
                    </>
                )}
            </AvatarPrimitive.Fallback>
        </AvatarPrimitive.Root>
    );
}

export { Avatar, avatarInitials, avatarVariants };
export type { AvatarProps };
