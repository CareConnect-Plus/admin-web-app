"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type {
    AnswerOption,
    Question,
    QuestionType,
} from "@/features/training/types";

export const PROMPT_MAX = 300; // ASSUMED: no contract yet
export const OPTION_MAX = 150; // ASSUMED: no contract yet
export const OPTIONS_MIN = 2;
export const OPTIONS_MAX = 4; // the Figma draws four

export type QuestionValues = {
    type: QuestionType | null;
    prompt: string;
    options: AnswerOption[];
    /** One id for single choice, several for multiple choice. */
    correct: string[];
};

/** Formik hands empty text to Yup as undefined, so read it safely. */
const textOf = (option: AnswerOption) =>
    ((option.text as string | undefined) ?? "").trim().toLowerCase();

const schema = Yup.object({
    type: Yup.string().nullable().required("Choose a question type"),
    prompt: Yup.string().trim().required("Enter the question"),
    options: Yup.mixed<AnswerOption[]>()
        .test(
            "filled",
            "Fill in every answer option, or remove the empty ones",
            value => Boolean(value?.every(textOf)),
        )
        .test("different", "Each answer option must be different", value => {
            const texts = (value ?? []).map(textOf);
            return new Set(texts).size === texts.length;
        }),
    correct: Yup.array().min(1, "Select the correct answer"),
});

const newId = () => crypto.randomUUID();

const BLANK_OPTIONS: AnswerOption[] = Array.from(
    { length: OPTIONS_MAX },
    (_, index) => ({ id: `blank-${index}`, text: "" }),
);

/** Adds a question, or edits `question` when it is given. */
export function useQuestionController({
    question,
    onSave,
}: {
    question: Question | null;
    onSave: (question: Question) => void;
}) {
    const formik = useFormik<QuestionValues>({
        initialValues: {
            type: question?.type ?? null,
            prompt: question?.prompt ?? "",
            options: question?.options ?? BLANK_OPTIONS,
            correct: question?.correct ?? [],
        },
        validationSchema: schema,
        onSubmit: values => {
            if (!values.type) return;
            onSave({
                id: question?.id ?? newId(),
                type: values.type,
                prompt: values.prompt.trim(),
                options: values.options.map(option => ({
                    ...option,
                    text: option.text.trim(),
                })),
                // One right answer, even if several were picked before the type changed.
                correct:
                    values.type === "SINGLE_CHOICE"
                        ? values.correct.slice(0, 1)
                        : values.correct,
            });
        },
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
            correct: correct.filter(answer => answer !== id),
        });

    const addOption = () =>
        void formik.setFieldValue("options", [
            ...options,
            { id: newId(), text: "" },
        ]);

    return { formik, setOption, removeOption, addOption };
}
