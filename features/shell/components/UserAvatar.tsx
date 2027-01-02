import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";

import { initialsOf } from "@/features/shell/initials";
import { cn } from "@/lib/utils";

type UserAvatarProps = {
    name: string;
    /** Their photo. Initials show without one, while it loads, or if it fails. */
    src?: string | null;
    /** `md` is the sidebar card dot (10px), `lg` the header dot (14px). */
    dot?: "md" | "lg";
    className?: string;
};

/**
 * A 40px avatar, photo or initials, with a decorative presence dot (spec 0004).
 * Hidden from assistive tech: the name sits next to it, or on its trigger's
 * label.
 */
export function UserAvatar({
    name,
    src,
    dot = "md",
    className,
}: UserAvatarProps) {
    return (
        <AvatarPrimitive.Root
            aria-hidden="true"
            className={cn(
                "border-border bg-brand-tint text-foreground relative flex size-10 shrink-0 items-center justify-center rounded-full border text-sm font-semibold",
                className,
            )}
        >
            {src && (
                <AvatarPrimitive.Image
                    src={src}
                    alt=""
                    className="size-full rounded-full object-cover"
                />
            )}
            <AvatarPrimitive.Fallback>
                {initialsOf(name)}
            </AvatarPrimitive.Fallback>
            <span
                className={cn(
                    "bg-success border-background absolute -right-px -bottom-px rounded-full border-[1.5px]",
                    dot === "lg" ? "size-3.5" : "size-2.5",
                )}
            />
        </AvatarPrimitive.Root>
    );
}
