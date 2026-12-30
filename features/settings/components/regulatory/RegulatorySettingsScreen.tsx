"use client";

import * as React from "react";

import { PageHeader } from "@/components/patterns/page";
import { selectUser } from "@/features/auth/reducer/authSlice";
import { useCan } from "@/features/permissions/hooks/useCan";
import { RegulatorySettingsForm } from "@/features/settings/components/regulatory/RegulatorySettingsForm";
import { RegulatorySettingsReadOnly } from "@/features/settings/components/regulatory/RegulatorySettingsReadOnly";
import type { RegulatorySettingsInput } from "@/features/settings/hooks/useRegulatorySettingsController";
import {
    HOSTING_REGION,
    REGULATORY_SETTINGS_STUB,
    type RegulatorySettings,
} from "@/features/settings/stubs/regulatorySettings";
import { notify } from "@/lib/notify";
import { useAppSelector } from "@/redux/hook";

/** STUB: how long the stubbed save takes, so the spinner shows. */
const STUB_DELAY_MS = 800;

/**
 * Regulatory & Compliance Settings (spec 0018): the platform's NITDA and NDPR
 * defaults. UI only: a save is kept on this page until the endpoint exists.
 */
export function RegulatorySettingsScreen() {
    const user = useAppSelector(selectUser);
    const canConfigure = useCan("SYSTEM_CONFIGURATION.write");
    // STUB: becomes the regulatory settings query.
    const [settings, setSettings] = React.useState(REGULATORY_SETTINGS_STUB);

    const save = async ({
        residencyConfirmed,
        ...input
    }: RegulatorySettingsInput): Promise<RegulatorySettings> => {
        // STUB: becomes the update settings mutation.
        await new Promise(resolve => setTimeout(resolve, STUB_DELAY_MS));
        // STUB: the API records the region, the time and the admin.
        const confirmation = settings.residency ?? {
            region: HOSTING_REGION,
            verifiedAt: new Date().toISOString(),
            verifiedBy: user?.fullName ?? user?.email ?? "",
        };
        const saved: RegulatorySettings = {
            ...input,
            residency: residencyConfirmed ? confirmation : null,
        };
        setSettings(saved);
        notify.success("Regulatory settings updated");
        return saved;
    };

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Regulatory & Compliance Settings"
                description="Manage platform-level NITDA and NDPR defaults inherited by all CareConnect tenants."
            />
            {canConfigure ? (
                <RegulatorySettingsForm settings={settings} onSave={save} />
            ) : (
                <RegulatorySettingsReadOnly settings={settings} />
            )}
        </div>
    );
}
