"use client";

import * as React from "react";

import { useQuery } from "@tanstack/react-query";

import { BrandLogo } from "@/components/patterns/brand-logo";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Loaded } from "@/components/patterns/states";
import { templatesQueries } from "@/features/notification-templates/api/templatesQueries";
import { fillSampleData } from "@/features/notification-templates/mergeFields";
import { TEMPLATE_TYPES } from "@/features/notification-templates/templateTypes";
import type {
    NotificationTemplate,
    TemplatePreview,
    TemplateType,
} from "@/features/notification-templates/types";

type SheetProps = { open: boolean; onOpenChange: (open: boolean) => void };

/** What is being written, which the API cannot preview until it is saved. */
export function TemplatePreviewSheet({
    email: { type, subject, body },
    ...sheet
}: SheetProps & {
    email: { type: TemplateType | null; subject: string; body: string };
}) {
    return (
        <PreviewSheet {...sheet} type={type}>
            <EmailPreview
                subject={fillSampleData(subject)}
                body={fillSampleData(body)}
            />
        </PreviewSheet>
    );
}

/** A saved template, with the API's own example values. */
export function SavedTemplatePreviewSheet({
    template: { id, type },
    ...sheet
}: SheetProps & { template: NotificationTemplate }) {
    const query = useQuery({
        ...templatesQueries.preview(id),
        enabled: sheet.open,
    });
    return (
        <PreviewSheet {...sheet} type={type}>
            <Loaded query={query} label="the preview">
                {preview => <EmailPreview {...preview} />}
            </Loaded>
        </PreviewSheet>
    );
}

/**
 * Preview Notification (spec 0026, Figma node 4604:122490): the email a tenant
 * would get, with sample data in place of the merge fields.
 */
function PreviewSheet({
    open,
    onOpenChange,
    type,
    children,
}: SheetProps & { type: TemplateType | null; children: React.ReactNode }) {
    const kind = type ? `${TEMPLATE_TYPES[type].emailName} email` : "email";

    return (
        <SideSheet
            open={open}
            onOpenChange={onOpenChange}
            title="Preview Notification"
            titleClassName="leading-[normal] font-bold"
            description={
                <span className="-mt-0.5 mb-1 block text-base leading-[normal]">
                    {`Review how the ${kind} looks with sample tenant data.`}
                </span>
            }
        >
            {children}
        </SideSheet>
    );
}

function EmailPreview({ subject, body }: TemplatePreview) {
    const titleId = React.useId();
    const paragraphs = (body ?? "")
        .trim()
        .split(/\n\s*\n/)
        .filter(Boolean);
    return (
        <section
            aria-labelledby={titleId}
            className="border-border divide-border divide-y overflow-hidden rounded-xl border"
        >
            <h3
                id={titleId}
                className="text-foreground px-5 py-4 text-lg leading-[normal] font-semibold"
            >
                Email preview
            </h3>
            <dl className="flex flex-col gap-1.75 px-5 py-3.5 text-sm leading-4.5">
                {[
                    ["From", "CareConnect"],
                    ["To", "admin@tenant.com"],
                    ["Subject", subject?.trim() || "No subject yet"],
                ].map(([label, value]) => (
                    <div key={label} className="flex gap-2">
                        <dt className="text-muted-foreground w-16.5 shrink-0">
                            {label}
                        </dt>
                        <dd className="text-foreground min-w-0 font-medium break-words">
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>
            <div className="bg-muted px-4 py-6 sm:px-7.5">
                <div className="border-border bg-card divide-border divide-y rounded-xl border">
                    <div className="px-5.5 py-3.5">
                        <BrandLogo className="h-10 w-30.5 object-contain object-left" />
                    </div>
                    <div className="text-foreground flex flex-col gap-3.75 p-5.5 text-base leading-[normal]">
                        {paragraphs.length > 0 ? (
                            paragraphs.map((paragraph, index) => (
                                <p
                                    key={index}
                                    className="break-words whitespace-pre-line"
                                >
                                    {paragraph}
                                </p>
                            ))
                        ) : (
                            <p className="text-muted-foreground">
                                No message written yet.
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
