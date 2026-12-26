import type { Metadata } from "next";

import { SatisfactionScreen } from "@/features/reports/components/satisfaction/SatisfactionScreen";

export const metadata: Metadata = {
    title: "Satisfaction rating",
};

/** Post visit patient satisfaction across carers and periods (spec 0014). */
export default function SatisfactionRatingPage() {
    return <SatisfactionScreen />;
}
