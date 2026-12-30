import type { Metadata } from "next";

import { MatrixScreen } from "@/features/training/components/matrix/MatrixScreen";

export const metadata: Metadata = {
    title: "Training matrix",
};

/** Who has completed their required training (spec 0030). */
export default function MatrixPage() {
    return <MatrixScreen />;
}
