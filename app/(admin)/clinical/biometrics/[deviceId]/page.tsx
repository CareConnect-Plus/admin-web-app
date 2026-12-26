import type { Metadata } from "next";

import { DeviceDetailScreen } from "@/features/clinical/components/biometrics/DeviceDetailScreen";

export const metadata: Metadata = {
    title: "Biometric device detail",
};

/** One linked device (spec 0011). */
export default async function DeviceDetailScreenPage(
    props: PageProps<"/clinical/biometrics/[deviceId]">,
) {
    const { deviceId } = await props.params;
    return <DeviceDetailScreen deviceId={decodeURIComponent(deviceId)} />;
}
