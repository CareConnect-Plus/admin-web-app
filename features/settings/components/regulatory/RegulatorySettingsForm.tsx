"use client";

import { CheckboxCardGroupField } from "@/components/form/checkbox-card-group-field";
import { CheckboxField } from "@/components/form/checkbox-field";
import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button } from "@/components/ui/button";
import { useDiscardGuard } from "@/features/roles/hooks/useDiscardGuard";
import {
    CardColumns,
    ConsentWithdrawalCard,
    DataResidencyCard,
    DataRetentionCard,
    ExportFormatCard,
} from "@/features/settings/components/regulatory/RegulatoryCards";
import {
    useRegulatorySettingsController,
    type RegulatorySettingsInput,
} from "@/features/settings/hooks/useRegulatorySettingsController";
import {
    EXPORT_FORMATS,
    RETENTION_KEYS,
    RETENTION_LABELS,
    WITHDRAWAL_ACTIONS,
    WITHDRAWAL_ACTION_KEYS,
    type RegulatorySettings,
} from "@/features/settings/stubs/regulatorySettings";

const ACTION_OPTIONS = WITHDRAWAL_ACTION_KEYS.map(key => ({
    value: key,
    ...WITHDRAWAL_ACTIONS[key],
}));

const FORMAT_OPTIONS = EXPORT_FORMATS.map(format => ({
    value: format,
    label: format,
}));

/** This Figma frame draws 48px inputs, taller than the kit's 40px. */
const FIELD_CLASS =
    "gap-1 **:data-[slot=input-group]:h-12 **:data-[slot=input-group]:rounded-sm **:data-[slot=input-group]:px-3";

/** The editable page, for admins who may configure the system (spec 0018). */
export function RegulatorySettingsForm({
    settings,
    onSave,
}: {
    settings: RegulatorySettings;
    onSave: (input: RegulatorySettingsInput) => Promise<RegulatorySettings>;
}) {
    const { formik, isLoading } = useRegulatorySettingsController({
        settings,
        onSave,
    });

    const guard = useDiscardGuard(formik.dirty);

    const save = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            className="h-12 px-4 font-semibold"
        >
            Save Changes
        </SubmitButton>
    );

    return (
        <>
            <Form
                formik={formik}
                aria-label="Regulatory & Compliance Settings"
                className="gap-8"
            >
                <CardColumns
                    left={
                        <>
                            <DataResidencyCard residency={settings.residency}>
                                <CheckboxField
                                    bordered
                                    label="I confirm all patient, carer and operational data are hosted exclusively within Nigeria-compliant data centres."
                                    field={formik.getFieldProps({
                                        name: "residencyConfirmed",
                                        type: "checkbox",
                                    })}
                                    meta={formik.getFieldMeta(
                                        "residencyConfirmed",
                                    )}
                                />
                            </DataResidencyCard>
                            <DataRetentionCard>
                                <div className="grid items-start gap-5 sm:grid-cols-2">
                                    {RETENTION_KEYS.map(key => (
                                        <TextField
                                            key={key}
                                            label={RETENTION_LABELS[key]}
                                            className={FIELD_CLASS}
                                            maxLength={3}
                                            inputMode="numeric"
                                            autoComplete="off"
                                            suffix="years"
                                            field={formik.getFieldProps(key)}
                                            meta={formik.getFieldMeta(key)}
                                        />
                                    ))}
                                </div>
                            </DataRetentionCard>
                        </>
                    }
                    right={
                        <>
                            <ConsentWithdrawalCard>
                                <RadioCardField
                                    // Names the group; the card heading already shows it.
                                    label="Default action on consent withdrawal"
                                    className="[&>[role=radiogroup]]:gap-5 [&>label]:sr-only"
                                    bordered
                                    options={ACTION_OPTIONS}
                                    field={formik.getFieldProps(
                                        "withdrawalAction",
                                    )}
                                    meta={formik.getFieldMeta(
                                        "withdrawalAction",
                                    )}
                                    helpers={formik.getFieldHelpers(
                                        "withdrawalAction",
                                    )}
                                />
                                {formik.values.withdrawalAction ===
                                    "SCHEDULED_DELETION" && (
                                    <TextField
                                        label="Cooling-off window"
                                        className={FIELD_CLASS}
                                        maxLength={3}
                                        inputMode="numeric"
                                        autoComplete="off"
                                        suffix="days"
                                        field={formik.getFieldProps(
                                            "coolingOffDays",
                                        )}
                                        meta={formik.getFieldMeta(
                                            "coolingOffDays",
                                        )}
                                    />
                                )}
                            </ConsentWithdrawalCard>
                            <ExportFormatCard>
                                <CheckboxCardGroupField
                                    label="Export Format"
                                    columns={2}
                                    options={FORMAT_OPTIONS}
                                    field={formik.getFieldProps(
                                        "exportFormats",
                                    )}
                                    meta={formik.getFieldMeta("exportFormats")}
                                    helpers={formik.getFieldHelpers(
                                        "exportFormats",
                                    )}
                                />
                            </ExportFormatCard>
                        </>
                    }
                />
                <div className="flex justify-end gap-4">
                    <Button
                        variant="secondary"
                        className="h-12 min-w-28 px-4 font-semibold"
                        disabled={isLoading}
                        onClick={() => formik.resetForm()}
                    >
                        Cancel
                    </Button>
                    {formik.dirty ? (
                        save
                    ) : (
                        <DisabledReason reason="No changes yet">
                            {save}
                        </DisabledReason>
                    )}
                </div>
            </Form>
            <ConfirmDialog
                {...guard.dialog}
                tone="warning"
                title="Discard changes?"
                description="Your changes to the regulatory settings will be lost."
                confirmLabel="Discard"
            />
        </>
    );
}
