import type { Metadata } from "next";

import { BiometricsScreen } from "@/features/clinical/components/biometrics/BiometricsScreen";

export const metadata: Metadata = {
    title: "Biometric devices",
};

/** The BLE devices linked to a patient (spec 0011). */
export default function BiometricsScreenPage() {
    return <BiometricsScreen />;
}
