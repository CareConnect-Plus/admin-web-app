import type { Metadata } from "next";

import { CourseDetailScreen } from "@/features/training/components/courses/CourseDetailScreen";

export const metadata: Metadata = {
    title: "LMS course detail",
};

/** One training course (spec 0030). */
export default async function CoursePage(
    props: PageProps<"/training/courses/[courseId]">,
) {
    const { courseId } = await props.params;
    return <CourseDetailScreen courseId={decodeURIComponent(courseId)} />;
}
