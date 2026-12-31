"use client";

import * as React from "react";

import { ConfirmDialog } from "@/components/patterns/dialogs";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Can } from "@/features/permissions/components/Can";
import { notify } from "@/lib/notify";

/** STUB: how long the stubbed save takes, so the spinner shows. */
const STUB_DELAY_MS = 800;

/** ASSUMED: the Figma states no formats or size limit. */
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_MEGABYTES = 2; // ASSUMED:

type OrganizationPhotoCardProps = {
    name: string;
    initialPhotoUrl: string | null;
};

/**
 * The organisation's photo, with Delete and Update for admins who may change it
 * (Figma node 4647:179222). UI only: a new photo is kept on this page until the
 * endpoint exists.
 */
export function OrganizationPhotoCard({
    name,
    initialPhotoUrl,
}: OrganizationPhotoCardProps) {
    const titleId = React.useId();
    const errorId = React.useId();
    const inputRef = React.useRef<HTMLInputElement>(null);
    const updateRef = React.useRef<HTMLButtonElement>(null);
    const [photoUrl, setPhotoUrl] = React.useState(initialPhotoUrl);
    const [saving, setSaving] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    const [deleting, setDeleting] = React.useState(false);

    // STUB: a picked photo is a local URL, freed once it is replaced.
    React.useEffect(() => {
        if (!photoUrl?.startsWith("blob:")) return;
        return () => URL.revokeObjectURL(photoUrl);
    }, [photoUrl]);

    const choose = async (file: File | undefined) => {
        if (!file) return;
        if (!PHOTO_TYPES.includes(file.type)) {
            setError(`${file.name} is not a JPG, PNG or WebP image`);
            return;
        }
        if (file.size > MAX_MEGABYTES * 1_000_000) {
            setError(`${file.name} is larger than ${MAX_MEGABYTES}MB`);
            return;
        }
        setError(null);
        setSaving(true);
        // STUB: becomes the photo upload mutation.
        await new Promise(resolve => setTimeout(resolve, STUB_DELAY_MS));
        setPhotoUrl(URL.createObjectURL(file)); // STUB:
        setSaving(false);
        notify.success("Organization photo updated");
    };

    const remove = async () => {
        // STUB: becomes the delete photo mutation.
        await new Promise(resolve => setTimeout(resolve, STUB_DELAY_MS));
        setPhotoUrl(null); // STUB:
        setError(null);
        notify.success("Organization photo deleted");
    };

    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex flex-col gap-4 rounded-md border p-6"
        >
            <div className="flex flex-col">
                <h2
                    id={titleId}
                    className="text-foreground text-base leading-[normal] font-semibold"
                >
                    Organization photo
                </h2>
                <p className="text-muted-foreground text-sm leading-[normal]">
                    This will be displayed on your profile.
                </p>
            </div>
            <div className="flex items-end gap-8">
                <span className="relative flex shrink-0">
                    <Avatar
                        key={photoUrl}
                        name={name}
                        src={photoUrl}
                        className="size-16 text-lg"
                    />
                    {/* Decorative, as on the sidebar's organisation card. */}
                    <span
                        aria-hidden="true"
                        className="bg-success border-background absolute -right-px -bottom-px size-2.5 rounded-full border-[1.5px]"
                    />
                </span>
                <Can permission="SYSTEM_CONFIGURATION.write">
                    <div className="flex items-center gap-4 pb-2">
                        {photoUrl && (
                            <Button
                                variant="link"
                                disabled={saving}
                                onClick={() => setDeleting(true)}
                                className="text-muted-foreground font-semibold"
                            >
                                Delete
                            </Button>
                        )}
                        <Button
                            ref={updateRef}
                            variant="link"
                            loading={saving}
                            aria-describedby={error ? errorId : undefined}
                            onClick={() => inputRef.current?.click()}
                            className="font-semibold"
                        >
                            {photoUrl ? "Update" : "Upload"}
                        </Button>
                        <input
                            ref={inputRef}
                            type="file"
                            hidden
                            aria-label="Organization photo file"
                            accept={PHOTO_TYPES.join(",")}
                            onChange={event => {
                                void choose(event.target.files?.[0]);
                                // So the same file can be picked again.
                                event.target.value = "";
                            }}
                        />
                    </div>
                </Can>
            </div>
            {error && (
                <p
                    id={errorId}
                    role="alert"
                    className="text-danger text-sm break-words"
                >
                    {error}
                </p>
            )}
            <ConfirmDialog
                open={deleting}
                onOpenChange={setDeleting}
                tone="danger"
                title="Delete organization photo?"
                description="Your organization's initials will show instead."
                confirmLabel="Delete photo"
                onConfirm={remove}
                returnFocusTo={updateRef}
            />
        </section>
    );
}
