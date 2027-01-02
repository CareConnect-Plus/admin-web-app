"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { QuestionRow } from "@/features/training/lib/courses";

export const PROMPT_MAX = 300; // ASSUMED: the contract has no limit
export const OPTION_MAX = 150; // ASSUMED: the contract has no limit
export const OPTIONS_MIN = 2;
export const OPTIONS_MAX = 4; // the Figma draws four

/** An answer option. The id only tells the boxes apart. */
type Option = { id: string; text: string };
export type QuestionValues = {
    prompt: string;
    options: Option[];
    /** The id of the one right option. */
    correct: string | null;
};

/** Formik hands empty text to Yup as undefined, so read it safely. */
const textOf = (option: Option) =>
    ((option.text as string | undefined) ?? "").trim().toLowerCase();

const schema = Yup.object({
    prompt: Yup.string().trim().required("Enter the question"),
    options: Yup.mixed<Option[]>()
        .test(
            "filled",
            "Fill in every answer option, or remove the empty ones",
            value => Boolean(value?.every(textOf)),
        )
        .test(
            "enough",
            "Add at least two answer options",
            value => (value?.length ?? 0) >= OPTIONS_MIN,
        )
        // A saved question may hold more. It is kept until someone edits it.
        .test(
            "few",
            "Use at most four answer options",
            value => (value?.length ?? 0) <= OPTIONS_MAX,
        )
        .test("different", "Each answer option must be different", value => {
            const texts = (value ?? []).map(textOf);
            return new Set(texts).size === texts.length;
        }),
    correct: Yup.string().nullable().required("Select the correct answer"),
});

const toOptions = (texts: readonly string[]): Option[] =>
    texts.map((text, index) => ({ id: `option-${index}`, text }));
const BLANK = toOptions(Array.from({ length: OPTIONS_MAX }, () => ""));

/** Adds a question, or edits `question` when it is given. */
export function useQuestionController({
    question,
    onSave,
}: {
    question: QuestionRow | null;
    onSave: (question: QuestionRow) => void;
}) {
    const saved = question ? toOptions(question.options) : BLANK;
    const formik = useFormik<QuestionValues>({
        initialValues: {
            prompt: question?.prompt ?? "",
            options: saved,
            correct: question
                ? (saved[question.correctIndex]?.id ?? null)
                : null,
        },
        validationSchema: schema,
        onSubmit: values =>
            onSave({
                // Keeps the saved id, and anything else the API sent with it.
                ...question,
                key: question?.key ?? crypto.randomUUID(),
                prompt: values.prompt.trim(),
                options: values.options.map(({ text }) => text.trim()),
                correctIndex: values.options.findIndex(
                    ({ id }) => id === values.correct,
                ),
            }),
    });

    const { options, correct } = formik.values;

    const setOption = (id: string, text: string) =>
        void formik.setFieldValue(
            "options",
            options.map(option =>
                option.id === id ? { ...option, text } : option,
            ),
        );

    const removeOption = (id: string) =>
        void formik.setValues({
            ...formik.values,
            options: options.filter(option => option.id !== id),
            correct: correct === id ? null : correct,
        });

    const addOption = () =>
        void formik.setFieldValue("options", [
            ...options,
            { id: crypto.randomUUID(), text: "" },
        ]);

    return { formik, setOption, removeOption, addOption };
}
