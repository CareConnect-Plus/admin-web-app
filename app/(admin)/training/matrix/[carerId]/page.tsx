import type { Metadata } from "next";

import { CarerTrainingScreen } from "@/features/training/components/matrix/CarerTrainingScreen";

export const metadata: Metadata = {
    title: "Training matrix detail",
};

/** One carer's training record (spec 0030). */
export default async function CarerTrainingPage(
    props: PageProps<"/training/matrix/[carerId]">,
) {
    const { carerId } = await props.params;
    return <CarerTrainingScreen carerId={decodeURIComponent(carerId)} />;
}
