import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { AvatarStack } from "@/components/patterns/avatar-stack";
import { Badge } from "@/components/ui/badge";
import { ROLE_STATUS_BADGE } from "@/features/roles/status";
import type { RoleCard as RoleCardData } from "@/features/roles/types";
import { formatDate } from "@/lib/format";

/**
 * One role in the list (spec 0007 AC-3), as in the Figma card. The "View
 * role" link stretches over the whole card, so a click anywhere opens the
 * role while Tab, Enter and cmd click still work on one real link.
 */
export function RoleCard({ role }: { role: RoleCardData }) {
    const status = ROLE_STATUS_BADGE[role.status];
    const { count, preview } = role.adminsAssigned;

    return (
        <article className="border-border bg-card hover:border-input relative flex h-full flex-col gap-5 rounded-xl border p-5 shadow-xs transition-colors">
            <div className="flex flex-col gap-1">
                <div className="flex items-start justify-between gap-4">
                    <h2 className="text-foreground min-w-0 text-lg leading-[25px] font-bold break-words">
                        {role.name}
                    </h2>
                    <Badge tone={status.tone} dot className="mt-0.5">
                        {status.label}
                    </Badge>
                </div>
                <p className="text-foreground line-clamp-2 text-sm">
                    {role.description}
                </p>
            </div>

            <div className="flex flex-col gap-1.5">
                <p className="text-muted-foreground text-xs">Admins Assigned</p>
                {count > 0 ? (
                    <AvatarStack people={preview} total={count} />
                ) : (
                    <p className="text-muted-foreground text-sm">
                        No admins assigned
                    </p>
                )}
            </div>

            <div className="mt-auto flex items-end justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                    <p className="text-muted-foreground text-xs">
                        Last modified{" "}
                        <time dateTime={role.lastModifiedAt}>
                            {formatDate(role.lastModifiedAt)}
                        </time>
                    </p>
                    {role.lastModifiedBy && (
                        <p className="text-foreground truncate text-sm font-medium">
                            By {role.lastModifiedBy.name}
                        </p>
                    )}
                </div>
                <Link
                    href={`/roles/${role.id}`}
                    className="text-primary focus-ring inline-flex shrink-0 items-center gap-2 rounded-sm text-sm font-semibold after:absolute after:inset-0 after:rounded-xl after:content-[''] hover:underline"
                >
                    View role
                    <span className="sr-only">: {role.name}</span>
                    <ArrowRightIcon aria-hidden="true" className="size-5" />
                </Link>
            </div>
        </article>
    );
}
