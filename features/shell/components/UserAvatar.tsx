import { initialsOf } from "@/features/shell/initials";
import { cn } from "@/lib/utils";

type UserAvatarProps = {
    name: string;
    /** `md` is the sidebar card dot (10px), `lg` the header dot (14px). */
    dot?: "md" | "lg";
    className?: string;
};

/**
 * A 40px initials avatar with a decorative presence dot. There is no avatar
 * image source yet (spec 0004), so it always shows initials. Hidden from
 * assistive tech: the name sits next to it, or on its trigger's label.
 */
export function UserAvatar({ name, dot = "md", className }: UserAvatarProps) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                "border-border bg-brand-tint text-foreground relative flex size-10 shrink-0 items-center justify-center rounded-full border text-sm font-semibold",
                className,
            )}
        >
            {initialsOf(name)}
            <span
                className={cn(
                    "bg-success border-background absolute -right-px -bottom-px rounded-full border-[1.5px]",
                    dot === "lg" ? "size-3.5" : "size-2.5",
                )}
            />
        </span>
    );
}
