import type { Metadata } from "next";

import { CoursesScreen } from "@/features/training/components/courses/CoursesScreen";

export const metadata: Metadata = {
    title: "LMS courses",
};

/** The organisation's training courses (spec 0030). */
export default function CoursesPage() {
    return <CoursesScreen />;
}
