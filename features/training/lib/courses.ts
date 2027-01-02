import type {
    CourseDetail,
    CourseInput,
    Material,
    MaterialInput,
    Question,
    QuestionInput,
} from "@/features/training/types";

/* The course rules (spec 0030): what is safe to open, publish and overwrite. */

export const PASS_MARK = { min: 1, max: 100 } as const;
export const ATTEMPTS = { min: 1, max: 10 } as const;
const within = (value: number, { min, max }: { min: number; max: number }) =>
    Number.isInteger(value) && value >= min && value <= max;

/** Only a full https link may open, or be added. */
export function isHttpsLink(link: string | null | undefined): link is string {
    if (!link || !/^https:\/\//i.test(link)) return false;
    return URL.canParse(link);
}

/** "Does not expire", "1 month", "18 months". */
export const validityText = (months: number | null | undefined) =>
    months == null
        ? "Does not expire"
        : `${months} ${months === 1 ? "month" : "months"}`;

/** "a description, a material and a question". */
export const listText = (words: readonly string[]) =>
    new Intl.ListFormat("en-GB").format(words);

/** What a course still needs before it can be published, in words. */
export function missingFrom(course: CourseDetail): string[] {
    const missing: string[] = [];
    if (!course.name.trim()) missing.push("a name");
    if (!course.description?.trim()) missing.push("a description");
    if (course.staffTypes.length === 0) missing.push("a staff type");
    if (course.materials.length === 0) missing.push("a material");
    if (course.questions.length === 0) missing.push("a question");
    if (!within(course.passMark, PASS_MARK))
        missing.push("a pass mark from 1 to 100");
    if (!within(course.maxAttempts, ATTEMPTS))
        missing.push("attempts from 1 to 10");
    return missing;
}

/** The question before every publish of a draft. */
export const publishText = (
    name: string,
    staffTypes: readonly string[],
    validityMonths: number | null | undefined,
) =>
    `${name} will be assigned to every active ${listText(staffTypes)}, due in 30 days. Certificate: ${validityText(validityMonths)}. They will be told now, and this cannot be taken back.`;

/**
 * A material or question on the form. `key` only tells the rows apart in the
 * browser, and is never sent.
 */
export type Row<T> = T & { key: string };
export type MaterialRow = Row<MaterialInput>;
export type QuestionRow = Row<QuestionInput>;

/** Saved items as form rows, holding everything the API sent but its blanks. */
export const toRows = <T extends Material | Question>(
    items: readonly T[],
): Row<T extends Material ? MaterialInput : QuestionInput>[] =>
    items.map(
        (item, index) =>
            ({
                ...Object.fromEntries(
                    Object.entries(item).filter(([, value]) => value != null),
                ),
                key: `saved-${index}`,
            }) as Row<T extends Material ? MaterialInput : QuestionInput>,
    );

/** The items to send, without their row keys. */
export const fromRows = <T extends { key: string }>(rows: readonly T[]) =>
    rows.map(row => {
        const item: Omit<T, "key"> & { key?: string } = { ...row };
        delete item.key;
        return item;
    });

type Content = {
    name: string;
    description?: string | null;
    validityMonths?: number | null;
    staffTypeIds: readonly string[];
    materials: readonly Partial<Material>[];
    questions: readonly Partial<Question>[];
    passMark: number;
    maxAttempts: number;
};

/** A course's content in one comparable text. Empty and missing are the same. */
const contentText = (course: Content) =>
    JSON.stringify([
        course.name,
        course.description || null,
        course.validityMonths ?? null,
        course.staffTypeIds.toSorted(),
        course.materials.map(({ id, title, type, minutes, videoUrl, body }) => [
            id ?? null,
            title,
            type,
            minutes ?? null,
            videoUrl || null,
            body || null,
        ]),
        course.questions.map(({ id, prompt, options, correctIndex }) => [
            id ?? null,
            prompt,
            options,
            correctIndex,
        ]),
        course.passMark,
        course.maxAttempts,
    ]);

const savedContent = (course: CourseDetail): Content => ({
    ...course,
    staffTypeIds: course.staffTypes.map(({ id }) => id),
});

/** True when nobody changed what a save would overwrite. */
export const sameCourse = (a: CourseDetail, b: CourseDetail) =>
    a.status === b.status &&
    contentText(savedContent(a)) === contentText(savedContent(b));

/** True when the saved course already holds what was sent. */
export const holdsInput = (now: CourseDetail, input: CourseInput) =>
    (now.status === "ACTIVE") === Boolean(input.publish) &&
    contentText(savedContent(now)) ===
        contentText({
            ...input,
            staffTypeIds: input.staffTypeIds ?? [],
            // A new item gets its id from the server.
            materials: (input.materials ?? []).map((item, i) => ({
                ...item,
                id: item.id ?? now.materials[i]?.id,
            })),
            questions: (input.questions ?? []).map((item, i) => ({
                ...item,
                id: item.id ?? now.questions[i]?.id,
            })),
            passMark: input.passMark ?? now.passMark,
            maxAttempts: input.maxAttempts ?? now.maxAttempts,
        });
