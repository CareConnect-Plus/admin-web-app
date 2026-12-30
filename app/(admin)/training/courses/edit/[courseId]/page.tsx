import type { Metadata } from "next";

import { EditCourseScreen } from "@/features/training/components/courses/CourseFormScreen";

export const metadata: Metadata = {
    title: "Edit training course",
};

/** Edit a training course (spec 0030). */
export default async function EditCoursePage(
    props: PageProps<"/training/courses/edit/[courseId]">,
) {
    const { courseId } = await props.params;
    return <EditCourseScreen courseId={decodeURIComponent(courseId)} />;
}
