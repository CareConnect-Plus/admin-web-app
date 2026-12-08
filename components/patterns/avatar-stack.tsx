import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type StackPerson = { fullName: string; avatarUrl?: string | null };

type AvatarStackProps = {
    /** The people to show, at most `max` of them. */
    people: readonly StackPerson[];
    /** Everyone in the group, shown or not. "+N" covers the rest. */
    total: number;
    /** Avatars before the "+N" chip. Default 3. */
    max?: number;
    className?: string;
};

/**
 * Overlapping 24px avatars plus a "+N" chip for the rest, as in the Figma
 * role cards. Screen readers hear one sentence ("Seun Adesanya, Ola Rotimi
 * and 2 more") instead of each avatar.
 */
function AvatarStack({ people, total, max = 3, className }: AvatarStackProps) {
    const shown = people.slice(0, max);
    const rest = Math.max(total - shown.length, 0);
    const names = shown.map(person => person.fullName);
    const summary =
        rest > 0
            ? `${names.join(", ")} and ${rest} more`
            : names.length > 1
              ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
              : (names[0] ?? "");

    return (
        <div
            data-slot="avatar-stack"
            className={cn("flex items-center", className)}
        >
            <span className="sr-only">{summary}</span>
            {shown.map((person, index) => (
                <Avatar
                    key={`${person.fullName}-${index}`}
                    name={person.fullName}
                    src={person.avatarUrl}
                    size="xs"
                    decorative
                    className="ring-background -mr-1 ring-[1.5px] last:mr-0"
                />
            ))}
            {rest > 0 && (
                <span
                    aria-hidden="true"
                    className="border-border bg-muted text-muted-foreground ring-background inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ring-[1.5px]"
                >
                    +{rest}
                </span>
            )}
        </div>
    );
}

export { AvatarStack };
export type { AvatarStackProps };
