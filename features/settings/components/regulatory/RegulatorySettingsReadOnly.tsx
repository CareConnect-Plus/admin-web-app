import {
    CardColumns,
    ConsentWithdrawalCard,
    DataResidencyCard,
    DataRetentionCard,
    ExportFormatCard,
    Fact,
    NotSet,
} from "@/features/settings/components/regulatory/RegulatoryCards";
import {
    RETENTION_KEYS,
    RETENTION_LABELS,
    WITHDRAWAL_ACTIONS,
    type RegulatorySettings,
} from "@/features/settings/stubs/regulatorySettings";

const count = (value: number, unit: string) =>
    `${value} ${unit}${value === 1 ? "" : "s"}`;

/** What a reader sees: the saved values, no controls (spec 0018 AC-7). */
export function RegulatorySettingsReadOnly({
    settings,
}: {
    settings: RegulatorySettings;
}) {
    const { withdrawalAction, coolingOffDays, exportFormats } = settings;
    return (
        <CardColumns
            left={
                <>
                    <DataResidencyCard residency={settings.residency} />
                    <DataRetentionCard>
                        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                            {RETENTION_KEYS.map(key => (
                                <Fact key={key} label={RETENTION_LABELS[key]}>
                                    {count(settings.retention[key], "year")}
                                </Fact>
                            ))}
                        </dl>
                    </DataRetentionCard>
                </>
            }
            right={
                <>
                    <ConsentWithdrawalCard>
                        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                            <Fact label="Default action">
                                {withdrawalAction ? (
                                    WITHDRAWAL_ACTIONS[withdrawalAction].label
                                ) : (
                                    <NotSet>Not chosen yet</NotSet>
                                )}
                            </Fact>
                            {coolingOffDays !== null && (
                                <Fact label="Cooling-off window">
                                    {count(coolingOffDays, "day")}
                                </Fact>
                            )}
                        </dl>
                    </ConsentWithdrawalCard>
                    <ExportFormatCard>
                        <dl>
                            <Fact label="Export Format">
                                {exportFormats.length > 0 ? (
                                    exportFormats.join(", ")
                                ) : (
                                    <NotSet>Not chosen yet</NotSet>
                                )}
                            </Fact>
                        </dl>
                    </ExportFormatCard>
                </>
            }
        />
    );
}
