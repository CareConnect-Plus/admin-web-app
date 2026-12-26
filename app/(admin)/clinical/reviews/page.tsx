import type { Metadata } from "next";

import { ReviewsScreen } from "@/features/clinical/components/reviews/ReviewsScreen";

export const metadata: Metadata = {
    title: "Clinical review schedule",
};

/** Patient review schedules (spec 0011). */
export default function ReviewsScreenPage() {
    return <ReviewsScreen />;
}
