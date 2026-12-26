"use client";

import * as React from "react";
import { CheckIcon, SearchIcon } from "lucide-react";

import { Form } from "@/components/form/form";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Input } from "@/components/ui/input";
import {
    ComposerBox,
    PersonAvatar,
} from "@/features/communication/components/messages/MessageBits";
import { useNewMessageController } from "@/features/communication/hooks/useNewMessageController";
import {
    MESSAGE_PEOPLE,
    SUGGESTED_RECIPIENTS,
    matchesPerson,
    type MessagePerson,
} from "@/features/communication/stubs/messages";
import { cn } from "@/lib/utils";

/**
 * The Figma New Message panel (spec 0015): search for a recipient by name or
 * email, pick one from the suggestions, write the message and send. UI only.
 */
export function NewMessageSheet({
    open,
    onOpenChange,
    onSend,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSend: (recipientId: string, text: string) => Promise<void>;
}) {
    const [query, setQuery] = React.useState("");
    const { formik, isLoading } = useNewMessageController({
        onSend: async (recipientId, text) => {
            await onSend(recipientId, text);
            setQuery("");
        },
    });

    const close = (next: boolean) => {
        if (!next) {
            formik.resetForm();
            setQuery("");
        }
        onOpenChange(next);
    };

    // STUB: suggestions and search become the people query.
    const people = query.trim()
        ? MESSAGE_PEOPLE.filter(p => matchesPerson(p, query))
        : SUGGESTED_RECIPIENTS;

    const searchId = React.useId();
    const messageId = React.useId();
    const recipientError =
        formik.submitCount > 0 ? formik.errors.recipientId : undefined;
    const textError = formik.submitCount > 0 ? formik.errors.text : undefined;

    return (
        <SideSheet
            open={open}
            onOpenChange={close}
            title="New Message"
            description={
                <span className="text-subtle-foreground text-base">
                    Start a private conversation.
                </span>
            }
            titleClassName="text-xl"
            divided
            className="w-[640px]"
        >
            <Form formik={formik} className="flex flex-col gap-6">
                <div className="flex flex-col gap-1">
                    <label
                        htmlFor={searchId}
                        className="text-foreground text-sm font-medium"
                    >
                        Recipient
                    </label>
                    <div className="relative">
                        <SearchIcon
                            aria-hidden="true"
                            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2"
                        />
                        <Input
                            id={searchId}
                            type="search"
                            value={query}
                            onChange={event => setQuery(event.target.value)}
                            placeholder="Search by name or email…"
                            autoComplete="off"
                            className="h-12 pl-10"
                        />
                    </div>
                </div>

                <fieldset
                    aria-invalid={recipientError ? true : undefined}
                    aria-describedby={
                        recipientError ? `${searchId}-error` : undefined
                    }
                    className="flex flex-col gap-4"
                >
                    <legend className="text-foreground mb-4 text-base font-medium">
                        {query.trim()
                            ? "Matching people"
                            : "Suggested recipients"}
                    </legend>
                    {people.length === 0 ? (
                        <p className="text-muted-foreground text-sm">
                            {`No one matches “${query.trim()}”.`}
                        </p>
                    ) : (
                        <div className="flex flex-col gap-4">
                            {people.map(person => (
                                <RecipientOption
                                    key={person.id}
                                    person={person}
                                    checked={
                                        formik.values.recipientId === person.id
                                    }
                                    onSelect={() =>
                                        formik.setFieldValue(
                                            "recipientId",
                                            person.id,
                                        )
                                    }
                                />
                            ))}
                        </div>
                    )}
                    {recipientError && (
                        <p
                            id={`${searchId}-error`}
                            className="text-danger text-sm"
                        >
                            {recipientError}
                        </p>
                    )}
                </fieldset>

                <div className="flex flex-col gap-2 pb-5">
                    <span
                        aria-hidden="true"
                        className="text-foreground text-sm font-medium"
                    >
                        Message
                    </span>
                    <ComposerBox
                        id={messageId}
                        label="Message"
                        value={formik.values.text}
                        onChange={value => formik.setFieldValue("text", value)}
                        sending={isLoading}
                        error={textError}
                    />
                </div>
            </Form>
        </SideSheet>
    );
}

/** One suggested recipient: a native radio, so arrow keys move between them. */
function RecipientOption({
    person,
    checked,
    onSelect,
}: {
    person: MessagePerson;
    checked: boolean;
    onSelect: () => void;
}) {
    return (
        <label
            className={cn(
                "has-[input:focus-visible]:outline-ring flex cursor-pointer items-center gap-3 rounded-lg py-3 transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2",
                checked ? "bg-muted -mx-3 px-3" : "hover:bg-muted -mx-3 px-3",
            )}
        >
            <input
                type="radio"
                name="recipientId"
                value={person.id}
                checked={checked}
                onChange={onSelect}
                className="sr-only"
            />
            <PersonAvatar person={person} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-foreground truncate text-base">
                    {person.name}
                </span>
                <span className="text-subtle-foreground text-sm">
                    {person.role}
                </span>
            </span>
            {checked && (
                <CheckIcon
                    aria-hidden="true"
                    className="text-primary size-5 shrink-0"
                />
            )}
        </label>
    );
}
