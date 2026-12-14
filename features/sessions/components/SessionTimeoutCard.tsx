"use client";

import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { SectionCard } from "@/components/patterns/page";
import { Badge } from "@/components/ui/badge";
import { useSessionTimeoutController } from "@/features/sessions/hooks/useSessionTimeoutController";
import type { SessionDetail } from "@/features/sessions/types";
import { formatDateTime, formatTime, isTodayInLagos } from "@/lib/format";

const TITLE = "Session timeout duration";
const DESCRIPTION =
    "Automatically sign out this session after a period of inactivity.";

/** "Current effective timeout: N minutes · Expires 14:05" (AC-13). */
function EffectiveTimeout({ session }: { session: SessionDetail }) {
    const { expiresAt } = session;
    const expires = expiresAt
        ? ` · Expires ${isTodayInLagos(expiresAt) ? formatTime(expiresAt) : formatDateTime(expiresAt)}`
        : "";
    return (
        <p className="text-foreground text-sm">
            Current effective timeout: {session.idleTimeoutMinutes} minutes
            {expires}
        </p>
    );
}

/** The editable card, for admins who may write access settings (AC-13, AC-14). */
export function SessionTimeoutCard({ session }: { session: SessionDetail }) {
    const { formik, dirty, isLoading } = useSessionTimeoutController(session);
    const overriding = formik.values.mode === "override";

    return (
        <SectionCard title={TITLE}>
            <Form
                formik={formik}
                aria-label={TITLE}
                className="flex flex-col gap-6"
            >
                <div className="grid gap-6 lg:grid-cols-2">
                    <p className="text-muted-foreground text-sm">
                        {DESCRIPTION}
                    </p>
                    <RadioCardField
                        // Visually hidden, so it names the group with the same words
                        // the card heading shows: sighted and screen-reader users get
                        // one name, not two.
                        label={TITLE}
                        className="[&>label]:sr-only"
                        field={formik.getFieldProps("mode")}
                        meta={formik.getFieldMeta("mode")}
                        helpers={formik.getFieldHelpers("mode")}
                        options={[
                            {
                                value: "default",
                                label: "Platform default",
                                description: `${session.defaultIdleTimeoutMinutes} minutes of inactivity`,
                                badge: (
                                    <Badge tone="neutral" dot>
                                        Default
                                    </Badge>
                                ),
                            },
                            {
                                value: "override",
                                label: "Override for this session",
                                content: (
                                    <TextField
                                        label="Minutes of inactivity"
                                        className="max-w-40 [&>label]:sr-only"
                                        type="number"
                                        inputMode="numeric"
                                        // Form state, not a permission (AC-13).
                                        disabled={!overriding}
                                        suffix="Minutes"
                                        field={formik.getFieldProps("minutes")}
                                        meta={formik.getFieldMeta("minutes")}
                                    />
                                ),
                            },
                        ]}
                    />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <EffectiveTimeout session={session} />
                    {dirty ? (
                        <SubmitButton formik={formik} loading={isLoading}>
                            Save Changes
                        </SubmitButton>
                    ) : (
                        <DisabledReason reason="No changes yet">
                            <SubmitButton formik={formik} ariaDisabled>
                                Save Changes
                            </SubmitButton>
                        </DisabledReason>
                    )}
                </div>
            </Form>
        </SectionCard>
    );
}

/** What a reader sees: the timeout in force, no controls (AC-15). */
export function SessionTimeoutReadOnly({
    session,
}: {
    session: SessionDetail;
}) {
    return (
        <SectionCard title={TITLE} description={DESCRIPTION}>
            <p className="text-foreground flex flex-wrap items-center gap-2 text-sm font-medium">
                Signs out after {session.idleTimeoutMinutes} minutes of
                inactivity
                <Badge tone="neutral" dot>
                    {session.idleTimeoutOverridden ? "Override" : "Default"}
                </Badge>
            </p>
            <EffectiveTimeout session={session} />
        </SectionCard>
    );
}
