import type { Metadata } from "next";

import { CourseFormScreen } from "@/features/training/components/courses/CourseFormScreen";

export const metadata: Metadata = {
    title: "Create training course",
};

/** Create a training course (spec 0030). */
export default function NewCoursePage() {
    return <CourseFormScreen />;
}
