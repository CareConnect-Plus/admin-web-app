"use client";

import * as React from "react";
import Link from "next/link";

import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { EyeIcon, PencilIcon } from "@/features/notification-templates/icons";
import { TEMPLATE_TYPES } from "@/features/notification-templates/templateTypes";
import type { NotificationTemplate } from "@/features/notification-templates/types";
import { Can } from "@/features/permissions/components/Can";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

/** One template on the list (Figma node 4604:122373). */
export function TemplateCard({
    template,
    inUse,
    onPreview,
}: {
    template: NotificationTemplate;
    /** The email uses this one. */
    inUse: boolean;
    onPreview: () => void;
}) {
    const titleId = React.useId();
    const { id, name, subject, updatedByName, updatedAt } = template;
    const { icon: Icon, description } = TEMPLATE_TYPES[template.type];

    return (
        <article
            aria-labelledby={titleId}
            className="border-border bg-card flex min-w-0 flex-col rounded-md border"
        >
            <div className="flex flex-1 flex-col gap-3.5 px-4.75 pt-4.25 pb-4.5">
                <div className="flex items-start gap-3">
                    <span className="bg-brand-tint text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
                        <Icon />
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.75">
                        {/* The badge goes under a name too long to share its line. */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h2
                                id={titleId}
                                className="text-foreground text-lg leading-[normal] font-semibold break-words"
                            >
                                {name}
                            </h2>
                            {inUse && (
                                <Badge
                                    tone="success"
                                    dot
                                    className="font-semibold"
                                >
                                    In use
                                </Badge>
                            )}
                        </div>
                        <p className="text-muted-foreground text-sm leading-[normal]">
                            {description}
                        </p>
                    </div>
                </div>
                <div className="bg-muted text-foreground flex flex-col gap-1 rounded-md px-3 py-2.5">
                    <p className="text-xs leading-[normal] font-semibold">
                        Subject line
                    </p>
                    <p className="text-sm leading-[normal] font-medium break-words">
                        {subject ?? "No subject yet"}
                    </p>
                </div>
                {(updatedByName || updatedAt) && (
                    <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-sm leading-[normal]">
                        {updatedByName && (
                            <span className="flex items-center gap-2">
                                <Avatar
                                    name={updatedByName}
                                    size="xs"
                                    decorative
                                    className="size-4.5 text-[0.5rem]"
                                />
                                {`Last updated by ${updatedByName}`}
                            </span>
                        )}
                        {updatedAt && (
                            <time dateTime={updatedAt}>
                                {formatDateTime(updatedAt)}
                            </time>
                        )}
                    </div>
                )}
            </div>
            <div className="border-border flex flex-wrap justify-end gap-4 border-t px-4.75 py-3.25">
                <Button
                    variant="secondary"
                    size="sm"
                    className="gap-2 font-semibold"
                    onClick={onPreview}
                >
                    <EyeIcon data-icon="inline-start" className="size-5" />
                    Preview <span className="sr-only">{name}</span>
                </Button>
                <Can permission="SYSTEM_CONFIGURATION.write">
                    <Link
                        href={`/notification-templates/edit/${id}`}
                        className={cn(
                            buttonVariants({
                                variant: "secondary",
                                size: "sm",
                            }),
                            "gap-2 font-semibold",
                        )}
                    >
                        <PencilIcon
                            data-icon="inline-start"
                            className="size-5"
                        />
                        Edit Template <span className="sr-only">{name}</span>
                    </Link>
                </Can>
            </div>
        </article>
    );
}
