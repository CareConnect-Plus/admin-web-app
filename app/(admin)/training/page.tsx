import { redirect } from "next/navigation";

/** Training & LMS opens on its first section, LMS course (spec 0030). */
export default function TrainingPage() {
    redirect("/training/courses");
}
