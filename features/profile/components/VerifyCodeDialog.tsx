"use client";

import * as React from "react";
import { XIcon } from "lucide-react";

import { Form } from "@/components/form/form";
import { OtpField } from "@/components/form/otp-field";
import { SubmitButton } from "@/components/form/submit-button";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { sentTo } from "@/features/auth/challenge";
import {
    CODE_LENGTH,
    useVerifyCodeController,
    type VerifyCodeOptions,
} from "@/features/profile/hooks/useVerifyCodeController";
import { formatCountdown } from "@/features/profile/profileLabels";

const FIRST_SLOT = '[data-slot="otp-slot"]';

/** The emailed code, asked for before a security change (Figma `4642:177235`). */
export function VerifyCodeDialog({
    open,
    onOpenChange,
    returnFocusTo,
    ...options
}: VerifyCodeOptions & {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    returnFocusTo: React.RefObject<HTMLElement | null>;
}) {
    const contentRef = React.useRef<HTMLDivElement>(null);
    // While a code is being checked, nothing closes the dialog.
    const [busy, setBusy] = React.useState(false);

    return (
        <Dialog
            open={open}
            onOpenChange={next => {
                if (!busy) onOpenChange(next);
            }}
        >
            <DialogContent
                ref={contentRef}
                showCloseButton={false}
                aria-busy={busy || undefined}
                initialFocus={() =>
                    contentRef.current?.querySelector<HTMLElement>(
                        FIRST_SLOT,
                    ) ?? true
                }
                finalFocus={returnFocusTo}
                className="gap-6"
            >
                <DialogHeader className="gap-0.5 pr-0">
                    <DialogTitle className="pr-10 leading-[normal] font-bold">
                        Enter Verification Code
                    </DialogTitle>
                    <DialogDescription className="text-base leading-[normal]">
                        We sent a 6-digit security code to{" "}
                        <strong className="font-bold">
                            {sentTo(options.challenge)}
                        </strong>
                        . Please enter it below.
                        {!options.enabled && (
                            <span className="text-foreground mt-3 block font-medium">
                                Once this is off, your password alone will sign
                                you in.
                            </span>
                        )}
                    </DialogDescription>
                </DialogHeader>
                {/* Mounted with the dialog, so each opening starts afresh. */}
                <VerifyCodeForm {...options} onBusyChange={setBusy} />
                <DialogClose
                    disabled={busy}
                    render={
                        <Button
                            variant="ghost"
                            size="icon-lg"
                            aria-label="Close"
                            className="text-sidebar-icon-soft absolute top-3 right-3"
                        />
                    }
                >
                    <XIcon aria-hidden="true" className="size-6" />
                </DialogClose>
            </DialogContent>
        </Dialog>
    );
}

function VerifyCodeForm({
    onBusyChange,
    ...options
}: VerifyCodeOptions & {
    onBusyChange: (busy: boolean) => void;
}) {
    const codeRef = React.useRef<HTMLDivElement>(null);
    const { formik, isLoading, canResend, secondsLeft, isResending, resend } =
        useVerifyCodeController(options);
    const complete = formik.values.code.length === CODE_LENGTH;

    React.useEffect(() => {
        onBusyChange(isLoading);
        return () => onBusyChange(false);
    }, [isLoading, onBusyChange]);

    const handleResend = async () => {
        await resend();
        // The Resend button gives way to the countdown, so move on to the code.
        codeRef.current?.querySelector<HTMLElement>(FIRST_SLOT)?.focus();
    };

    const verify = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            size="lg"
            className="font-semibold"
        >
            Verify
        </SubmitButton>
    );

    return (
        <Form formik={formik} aria-label="Verification code" className="gap-4">
            <div ref={codeRef}>
                <OtpField
                    label="OTP code"
                    length={CODE_LENGTH}
                    disabled={isLoading}
                    field={formik.getFieldProps("code")}
                    meta={formik.getFieldMeta("code")}
                    helpers={formik.getFieldHelpers("code")}
                    className="**:data-[slot=otp-slot]:rounded-sm **:data-[slot=otp-slot]:text-[1.75rem] [&>label]:leading-4.5"
                />
            </div>
            {canResend && (
                <p className="text-muted-foreground flex flex-wrap items-center gap-1 text-sm">
                    Didn&rsquo;t get code?
                    {secondsLeft > 0 ? (
                        <>
                            {" "}
                            Resend in{" "}
                            <span className="text-primary font-semibold tabular-nums">
                                {formatCountdown(secondsLeft)}
                            </span>
                        </>
                    ) : (
                        <Button
                            variant="link"
                            className="font-semibold"
                            loading={isResending}
                            disabled={isLoading}
                            onClick={() => void handleResend()}
                        >
                            Resend
                        </Button>
                    )}
                </p>
            )}
            <div className="grid grid-cols-2 gap-3 pt-10">
                <DialogClose
                    disabled={isLoading}
                    render={
                        <Button
                            variant="secondary"
                            size="lg"
                            className="font-semibold"
                        />
                    }
                >
                    Cancel
                </DialogClose>
                {complete ? (
                    verify
                ) : (
                    <DisabledReason
                        reason={`Enter the ${CODE_LENGTH} digit code`}
                    >
                        {verify}
                    </DisabledReason>
                )}
            </div>
        </Form>
    );
}
