"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";

import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { ClashDialog, QuestionDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { PageHeader } from "@/components/patterns/page";
import { Loaded } from "@/components/patterns/states";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { templatesQueries } from "@/features/notification-templates/api/templatesQueries";
import { MergeBodyField } from "@/features/notification-templates/components/MergeBodyField";
import { TemplatePreviewSheet } from "@/features/notification-templates/components/TemplatePreviewSheet";
import { useSaveTemplate } from "@/features/notification-templates/hooks/useSaveTemplate";
import {
    NAME_MAX,
    SUBJECT_MAX,
    TEMPLATE_BODY_MAX,
    useTemplateController,
} from "@/features/notification-templates/hooks/useTemplateController";
import { InfoCircleIcon } from "@/features/notification-templates/icons";
import {
    isInUse,
    templateInUse,
} from "@/features/notification-templates/inUse";
import { MERGE_FIELDS } from "@/features/notification-templates/mergeFields";
import {
    TEMPLATE_TYPE_KEYS,
    TEMPLATE_TYPES,
} from "@/features/notification-templates/templateTypes";
import type {
    NotificationTemplate,
    TemplateType,
} from "@/features/notification-templates/types";
import { MessagesIcon } from "@/features/shell/icons";
import { cn } from "@/lib/utils";

const LIST = "/notification-templates";

const TYPE_OPTIONS = TEMPLATE_TYPE_KEYS.map(value => ({
    value,
    label: TEMPLATE_TYPES[value].label,
}));

/** This Figma frame draws 48px controls with a 6px radius, 4px under the label. */
const FIELD = "gap-1 [&>label]:leading-4.5";
const INPUT_CLASS = `${FIELD} **:data-[slot=input]:h-12 **:data-[slot=input]:rounded-sm **:data-[slot=input]:px-3`;
const SELECT_CLASS = `${FIELD} **:data-[slot=select-trigger]:h-12 **:data-[slot=select-trigger]:rounded-sm **:data-[slot=select-trigger]:px-3`;

type EmailBox = HTMLInputElement | HTMLTextAreaElement;

/** Edit Template (Figma node 4604:122662). */
export function EditTemplateScreen({ id }: { id: string }) {
    const [turn, setTurn] = React.useState(0);
    const query = useQuery({
        ...templatesQueries.detail(id),
        // The form keeps the version it opens with, so never an old one.
        refetchOnMount: "always",
    });
    const status = query.error?.status;
    // ASSUMED: an id that is not a UUID answers 400, an unknown one 404.
    if (!query.data && (status === 404 || status === 400)) notFound();
    return (
        <Loaded
            query={query}
            label="this template"
            waiting={!query.isFetchedAfterMount}
        >
            {template => (
                <TemplateFormScreen
                    key={turn}
                    template={template}
                    onReload={() => setTurn(turn + 1)}
                />
            )}
        </Loaded>
    );
}

/**
 * Create Notification Template, or Edit when `template` is given (spec 0026,
 * Figma nodes 4604:122526, 4604:122594 and 4604:122662). Goes back to the list
 * once saved.
 */
export function TemplateFormScreen({
    template: latest = null,
    type = null,
    onReload = () => {},
}: {
    template?: NotificationTemplate | null;
    /** The type a new one starts with. */
    type?: TemplateType | null;
    /** Starts the form again from the newest version. */
    onReload?: () => void;
}) {
    // As it was when the form opened, whatever refreshes behind it.
    const [template] = React.useState(latest);
    const router = useRouter();
    const { save, clashDialog, questionDialog } = useSaveTemplate();
    const [previewOpen, setPreviewOpen] = React.useState(false);
    // The subject or body, whichever was used last: merge fields go there.
    const lastBox = React.useRef<EmailBox | null>(null);
    const bodyId = React.useId();
    const detailsId = React.useId();

    const { formik, isLoading } = useTemplateController({
        template,
        type,
        onSave: async input => {
            const result = await save(template, input, onReload);
            if (result === "saved") router.push(LIST);
            return result;
        },
    });
    const { values, dirty } = formik;

    const insert = async (token: string) => {
        const box =
            lastBox.current ??
            document.getElementById(bodyId)?.querySelector("textarea");
        if (!box) return;
        const name = box.name === "subject" ? "subject" : "body";
        const text = values[name];
        const used = lastBox.current !== null;
        const start = used ? (box.selectionStart ?? text.length) : text.length;
        const end = used ? (box.selectionEnd ?? start) : start;
        await formik.setFieldValue(
            name,
            text.slice(0, start) + token + text.slice(end),
        );
        box.focus();
        box.setSelectionRange(start + token.length, start + token.length);
    };

    const previewButton = (
        <Button
            variant="secondary"
            className="h-12 min-w-28 font-semibold"
            onClick={() => setPreviewOpen(true)}
        >
            Preview
        </Button>
    );
    const submit = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            className="h-12 min-w-28 font-semibold"
        >
            {template ? "Save Changes" : "Create Template"}
        </SubmitButton>
    );

    return (
        <div className="flex flex-col gap-8">
            {/* This Figma frame draws a 28px bold title, 7px above its text. */}
            <PageHeader
                className="[&_h1]:text-[1.75rem] [&_h1]:leading-[normal] [&_h1]:font-bold [&>div>div:first-child]:gap-1.75"
                breadcrumb={[
                    { label: "Communications", icon: MessagesIcon },
                    { label: "Notification templates", href: LIST },
                    { label: template ? "Edit template" : "Create template" },
                ]}
                title={
                    template ? "Edit Template" : "Create Notification Template"
                }
                description={
                    <span className="block text-base leading-[normal]">
                        {template
                            ? TEMPLATE_TYPES[template.type].editText
                            : "Write a new email template for an automated notification."}
                    </span>
                }
            />
            <Form
                formik={formik}
                className="gap-8"
                onFocus={event => {
                    const box = event.target as Element;
                    if (
                        box instanceof HTMLTextAreaElement ||
                        (box instanceof HTMLInputElement &&
                            box.name === "subject")
                    ) {
                        lastBox.current = box;
                    }
                }}
            >
                <div className="grid items-start gap-6 xl:grid-cols-[548px_minmax(0,1fr)]">
                    <section
                        aria-labelledby={detailsId}
                        className="border-border bg-card flex min-w-0 flex-col gap-4 rounded-md border p-4.75"
                    >
                        <h2
                            id={detailsId}
                            className="text-foreground text-lg leading-[normal] font-semibold"
                        >
                            Template details
                        </h2>
                        <div className="flex flex-col gap-6">
                            <SelectField
                                label="Notification Type"
                                placeholder="Select notification type"
                                options={TYPE_OPTIONS}
                                className={SELECT_CLASS}
                                field={formik.getFieldProps("type")}
                                meta={formik.getFieldMeta("type")}
                                helpers={formik.getFieldHelpers("type")}
                            />
                            <InUseNote template={template} type={values.type} />
                            <TextField
                                label="Template Name"
                                placeholder="Enter a template name"
                                autoComplete="off"
                                maxLength={NAME_MAX}
                                className={INPUT_CLASS}
                                field={formik.getFieldProps("name")}
                                meta={formik.getFieldMeta("name")}
                            />
                            <TextField
                                label="Subject Line"
                                placeholder="Enter a subject line"
                                autoComplete="off"
                                maxLength={SUBJECT_MAX}
                                className={INPUT_CLASS}
                                field={formik.getFieldProps("subject")}
                                meta={formik.getFieldMeta("subject")}
                            />
                            <div id={bodyId}>
                                <MergeBodyField
                                    label="Body Content"
                                    placeholder="Write your notification email..."
                                    hint="Merge fields are replaced with tenant data when the email is sent."
                                    maxLength={TEMPLATE_BODY_MAX}
                                    className={FIELD}
                                    field={formik.getFieldProps("body")}
                                    meta={formik.getFieldMeta("body")}
                                />
                            </div>
                        </div>
                    </section>
                    <MergeFieldsCard onInsert={token => void insert(token)} />
                </div>
                <div className="flex flex-wrap justify-end gap-4">
                    <Link
                        href={LIST}
                        className={cn(
                            buttonVariants({ variant: "secondary" }),
                            "h-12 min-w-28 font-semibold",
                        )}
                    >
                        Cancel
                    </Link>
                    {values.subject.trim() || values.body.trim() ? (
                        previewButton
                    ) : (
                        <DisabledReason reason="Write a subject or a body first">
                            {previewButton}
                        </DisabledReason>
                    )}
                    {dirty ? (
                        submit
                    ) : (
                        <DisabledReason
                            reason={
                                template
                                    ? "No changes yet"
                                    : "Enter the template details first"
                            }
                        >
                            {submit}
                        </DisabledReason>
                    )}
                </div>
            </Form>

            <TemplatePreviewSheet
                open={previewOpen}
                onOpenChange={setPreviewOpen}
                email={values}
            />
            <ClashDialog {...clashDialog} />
            <QuestionDialog {...questionDialog} />
        </div>
    );
}

/**
 * What saving does to the emails being sent now. Says nothing until the
 * templates load; the save reads them again and asks.
 */
function InUseNote({
    template,
    type,
}: {
    template: NotificationTemplate | null;
    /** The type chosen in the form. */
    type: TemplateType | null;
}) {
    const { data: templates = [] } = useQuery(templatesQueries.list());
    if (template)
        return (
            isInUse(templates, template) && (
                <Alert tone="info">
                    This template is in use. Your changes apply to the next
                    email.
                </Alert>
            )
        );
    if (!type || !templates.some(other => other.type === type)) return null;
    const inUse = templateInUse(templates, type);
    return (
        <Alert tone="warning">
            {inUse
                ? `${inUse.name} is in use for this type. Creating this template replaces it.`
                : "This type already has a template. The new one will be used in its place."}
        </Alert>
    );
}

/** Available merge fields: each plus button puts its field at the cursor. */
function MergeFieldsCard({ onInsert }: { onInsert: (token: string) => void }) {
    const titleId = React.useId();
    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card min-w-0 rounded-xl border"
        >
            <div className="border-border flex flex-col gap-1 border-b px-4.75 py-4.25">
                <h2
                    id={titleId}
                    className="text-foreground text-lg leading-[normal] font-semibold"
                >
                    Available merge fields
                </h2>
                <p className="text-muted-foreground text-sm leading-[normal]">
                    Insert these fields into the subject or body.
                </p>
            </div>
            <ul className="flex flex-col gap-2.5 px-3.75 py-3.5">
                {MERGE_FIELDS.map(({ token, description }) => (
                    <li
                        key={token}
                        className="bg-muted flex items-center gap-2 rounded-md px-2.5 py-2.25"
                    >
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm leading-[normal]">
                            <span className="text-info break-words">
                                {token}
                            </span>
                            <span className="text-foreground">
                                {description}
                            </span>
                        </span>
                        <Button
                            variant="secondary"
                            size="icon-sm"
                            className="size-8.5 rounded-sm"
                            aria-label={`Insert ${token}`}
                            onClick={() => onInsert(token)}
                        >
                            <PlusIcon aria-hidden="true" className="size-5" />
                        </Button>
                    </li>
                ))}
            </ul>
            <p className="text-subtle-foreground flex items-center gap-1.75 px-3.75 pb-3.5 text-xs leading-[normal]">
                <InfoCircleIcon className="shrink-0" />
                Fields are validated when you save.
            </p>
        </section>
    );
}
