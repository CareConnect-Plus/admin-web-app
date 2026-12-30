"use client";

import * as React from "react";
import type { FieldHelperProps } from "formik";
import { PlusIcon, XIcon } from "lucide-react";

import { FieldShell } from "@/components/form/field-shell";
import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { TextareaField } from "@/components/form/textarea-field";
import { SideSheet } from "@/components/patterns/side-sheet";
import { Button } from "@/components/ui/button";
import {
    SELECT_CLASS,
    TEXTAREA_CLASS,
} from "@/features/training/components/TrainingBits";
import {
    OPTION_MAX,
    OPTIONS_MAX,
    OPTIONS_MIN,
    PROMPT_MAX,
    useQuestionController,
} from "@/features/training/hooks/useQuestionController";
import { CheckCircleSolidIcon } from "@/features/training/icons";
import {
    optionLetter,
    QUESTION_TYPES,
} from "@/features/training/trainingLabels";
import type { Question } from "@/features/training/types";

type QuestionsSheetProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** What the questions are for, in the sheet's supporting line. */
    subject: string;
    questions: readonly Question[];
    /** Leave out to only show the questions. */
    onChange?: (questions: Question[]) => void;
};

const TYPE_OPTIONS = Object.entries(QUESTION_TYPES).map(([value, label]) => ({
    value,
    label,
}));

/**
 * Assessment Questions (spec 0030, Figma nodes 4458:38116, 4458:38162 and
 * 4458:38207): the list of questions, and the form that adds or edits one.
 * Render it outside the course form, or its submit would reach that form too.
 */
export function QuestionsSheet(props: QuestionsSheetProps) {
    // A new body each time it opens, so it starts on the right view.
    return props.open ? <OpenSheet {...props} /> : null;
}

function OpenSheet({
    open,
    onOpenChange,
    subject,
    questions,
    onChange,
}: QuestionsSheetProps) {
    // The question being edited, "new" for a new one, or null for the list.
    const [editing, setEditing] = React.useState<Question | "new" | null>(
        onChange && questions.length === 0 ? "new" : null,
    );
    const formId = React.useId();
    const close = () => onOpenChange(false);
    const readOnly = !onChange;
    const footerButton = "h-11 flex-1 font-semibold";

    const save = (question: Question) => {
        const exists = questions.some(item => item.id === question.id);
        onChange?.(
            exists
                ? questions.map(item =>
                      item.id === question.id ? question : item,
                  )
                : [...questions, question],
        );
        setEditing(null);
    };

    return (
        <SideSheet
            open={open}
            onOpenChange={onOpenChange}
            title="Assessment Questions"
            description={
                <span className="block text-base leading-[normal]">
                    {readOnly
                        ? `Assessment questions for ${subject}.`
                        : `Add assessment questions for ${subject}.`}
                </span>
            }
            divided
            className="w-[639px]"
            titleClassName="text-xl leading-[normal]"
            footerClassName="flex-nowrap border-t-0 pt-8 pb-6"
            footer={
                readOnly ? (
                    <Button
                        variant="secondary"
                        className={footerButton}
                        onClick={close}
                    >
                        Close
                    </Button>
                ) : editing === null ? (
                    <>
                        <Button
                            variant="secondary"
                            className={footerButton}
                            onClick={close}
                        >
                            {questions.length > 0 ? "Done" : "Cancel"}
                        </Button>
                        <Button
                            className={footerButton}
                            onClick={() => setEditing("new")}
                        >
                            {questions.length > 0
                                ? "Add Another Question"
                                : "Add Question"}
                        </Button>
                    </>
                ) : (
                    <>
                        <Button
                            variant="secondary"
                            className={footerButton}
                            onClick={() =>
                                questions.length > 0
                                    ? setEditing(null)
                                    : close()
                            }
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form={formId}
                            className={footerButton}
                        >
                            {editing === "new"
                                ? "Add Question"
                                : "Save Question"}
                        </Button>
                    </>
                )
            }
        >
            {editing === null ? (
                <QuestionList
                    questions={questions}
                    onEdit={readOnly ? undefined : setEditing}
                    onDelete={id =>
                        onChange?.(questions.filter(item => item.id !== id))
                    }
                />
            ) : (
                <QuestionForm
                    key={editing === "new" ? "new" : editing.id}
                    formId={formId}
                    number={
                        editing === "new"
                            ? questions.length + 1
                            : questions.findIndex(q => q.id === editing.id) + 1
                    }
                    question={editing === "new" ? null : editing}
                    onSave={save}
                />
            )}
        </SideSheet>
    );
}

function QuestionList({
    questions,
    onEdit,
    onDelete,
}: {
    questions: readonly Question[];
    /** Leave out to hide Edit and Delete. */
    onEdit?: (question: Question) => void;
    onDelete: (id: string) => void;
}) {
    const headingRef = React.useRef<HTMLHeadingElement>(null);
    return (
        <div className="flex flex-col gap-6">
            <h3
                ref={headingRef}
                tabIndex={-1}
                className="text-foreground text-lg leading-[normal] font-bold outline-none"
            >
                Questions
            </h3>
            {questions.length === 0 && (
                <p className="text-muted-foreground text-sm">
                    No questions yet.
                </p>
            )}
            <ol className="flex flex-col gap-4">
                {questions.map((question, index) => (
                    <li
                        key={question.id}
                        className="border-border flex flex-col gap-4 rounded-md border p-4"
                    >
                        <h4 className="text-foreground text-base leading-[normal] font-semibold">
                            {`Question ${index + 1}`}
                        </h4>
                        <p className="text-foreground text-sm leading-[normal] font-medium">
                            {question.prompt}
                        </p>
                        <ul className="text-muted-foreground flex flex-col gap-4 text-sm font-medium">
                            {question.options.map((option, position) => (
                                <li
                                    key={option.id}
                                    className="flex min-h-6 items-center gap-1"
                                >
                                    <span className="min-w-0 flex-1 wrap-break-word">
                                        {`${optionLetter(position)}. ${option.text}`}
                                    </span>
                                    {question.correct.includes(option.id) && (
                                        <>
                                            <CheckCircleSolidIcon className="text-success shrink-0" />
                                            <span className="sr-only">
                                                Correct answer
                                            </span>
                                        </>
                                    )}
                                </li>
                            ))}
                        </ul>
                        <div className="flex items-center justify-between gap-3">
                            <span className="border-neutral-border bg-neutral-tint text-neutral inline-flex h-5 items-center rounded-md border px-2 text-xs font-semibold">
                                {QUESTION_TYPES[question.type]}
                            </span>
                            {onEdit && (
                                <span className="flex items-center gap-3 text-sm font-semibold">
                                    <button
                                        type="button"
                                        aria-label={`Edit question ${index + 1}`}
                                        onClick={() => onEdit(question)}
                                        className="text-foreground focus-ring cursor-pointer rounded-sm hover:underline"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        aria-label={`Delete question ${index + 1}`}
                                        onClick={() => {
                                            onDelete(question.id);
                                            headingRef.current?.focus();
                                        }}
                                        className="text-danger focus-ring cursor-pointer rounded-sm hover:underline"
                                    >
                                        Delete
                                    </button>
                                </span>
                            )}
                        </div>
                    </li>
                ))}
            </ol>
        </div>
    );
}

function QuestionForm({
    formId,
    number,
    question,
    onSave,
}: {
    formId: string;
    number: number;
    question: Question | null;
    onSave: (question: Question) => void;
}) {
    const { formik, setOption, removeOption, addOption } =
        useQuestionController({ question, onSave });
    const { type, options, correct } = formik.values;

    const answerOptions = options.map((option, index) => ({
        value: option.id,
        label: `Option ${optionLetter(index)}`,
    }));
    const optionsError =
        formik.touched.options && typeof formik.errors.options === "string"
            ? formik.errors.options
            : undefined;
    const correctError =
        formik.touched.correct && formik.errors.correct
            ? String(formik.errors.correct)
            : undefined;
    // Single choice shows one value, kept as a list of one.
    const oneCorrect: FieldHelperProps<string | null> = {
        setValue: async value => {
            await formik.setFieldValue("correct", value ? [value] : []);
        },
        setTouched: async touched => {
            await formik.setFieldTouched("correct", touched);
        },
        setError: error => formik.setFieldError("correct", error),
    };
    const answer = {
        label: "Correct Answer",
        options: answerOptions,
        className: SELECT_CLASS,
    };

    return (
        <Form formik={formik} id={formId} className="gap-6">
            <div className="flex items-start justify-between gap-2.5">
                <h3 className="text-foreground pt-1.5 text-lg leading-[normal] font-bold">
                    {`Question ${number}`}
                </h3>
                <SelectField
                    label="Question type"
                    placeholder="Select question type"
                    options={TYPE_OPTIONS}
                    className="w-50.5 [&_[data-slot=select-trigger]]:h-9 [&_[data-slot=select-trigger]]:rounded-sm [&_[data-slot=select-trigger]]:px-3 [&_button_svg]:size-5 [&>label]:sr-only"
                    field={formik.getFieldProps("type")}
                    meta={formik.getFieldMeta("type")}
                    helpers={formik.getFieldHelpers("type")}
                />
            </div>
            <TextareaField
                label="Question Prompt"
                placeholder="Enter your question here...."
                maxLength={PROMPT_MAX}
                className={`${TEXTAREA_CLASS} **:data-[slot=textarea]:min-h-27.75 **:data-[slot=textarea]:py-4`}
                field={formik.getFieldProps("prompt")}
                meta={formik.getFieldMeta("prompt")}
            />
            <FieldShell
                label="Answer Options"
                error={optionsError}
                className="gap-1 [&>label]:leading-4.5"
            >
                {(
                    {
                        id,
                        "aria-describedby": describedBy,
                        "aria-invalid": invalid,
                    },
                    { labelId },
                ) => (
                    <div
                        id={id}
                        role="group"
                        aria-labelledby={labelId}
                        aria-describedby={describedBy}
                        className="flex flex-col gap-4"
                    >
                        {options.map((option, index) => {
                            const letter = optionLetter(index);
                            return (
                                <div
                                    key={option.id}
                                    className="flex items-center gap-3"
                                >
                                    <div className="border-neutral-border hover:border-input outline-ring has-[input[aria-invalid]]:border-danger flex h-12.5 min-w-0 flex-1 items-center gap-1 rounded-xl border px-4 text-sm font-medium transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-solid">
                                        {option.text && (
                                            <span aria-hidden="true">
                                                {`${letter}.`}
                                            </span>
                                        )}
                                        <input
                                            key="input"
                                            type="text"
                                            aria-label={`Option ${letter}`}
                                            aria-invalid={invalid}
                                            placeholder={`Option ${letter}`}
                                            maxLength={OPTION_MAX}
                                            autoComplete="off"
                                            value={option.text}
                                            onChange={event =>
                                                setOption(
                                                    option.id,
                                                    event.target.value,
                                                )
                                            }
                                            onBlur={() =>
                                                // Only the last box: earlier, the rest are still empty.
                                                index === options.length - 1 &&
                                                void formik.setFieldTouched(
                                                    "options",
                                                    true,
                                                )
                                            }
                                            className="placeholder:text-placeholder h-full min-w-0 flex-1 bg-transparent outline-none"
                                        />
                                    </div>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`Remove option ${letter}`}
                                        ariaDisabled={
                                            options.length <= OPTIONS_MIN
                                        }
                                        onClick={() => removeOption(option.id)}
                                        className="-mr-2"
                                    >
                                        <XIcon
                                            aria-hidden="true"
                                            className="size-4.5"
                                        />
                                    </Button>
                                </div>
                            );
                        })}
                        {options.length < OPTIONS_MAX && (
                            <Button
                                type="button"
                                variant="link"
                                size="sm"
                                className="w-fit px-0"
                                onClick={addOption}
                            >
                                <PlusIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                                Add option
                            </Button>
                        )}
                    </div>
                )}
            </FieldShell>
            {type === "MULTIPLE_CHOICE" ? (
                <SelectField
                    {...answer}
                    multiple
                    placeholder="Select every correct answer"
                    field={formik.getFieldProps("correct")}
                    meta={{
                        ...formik.getFieldMeta("correct"),
                        error: correctError,
                    }}
                    helpers={formik.getFieldHelpers("correct")}
                />
            ) : (
                <SelectField
                    {...answer}
                    multiple={false}
                    placeholder="Select correct answer"
                    field={{
                        ...formik.getFieldProps("correct"),
                        value: correct[0] ?? null,
                    }}
                    meta={{
                        value: correct[0] ?? null,
                        touched: Boolean(formik.touched.correct),
                        error: correctError,
                        initialTouched: false,
                    }}
                    helpers={oneCorrect}
                />
            )}
        </Form>
    );
}
