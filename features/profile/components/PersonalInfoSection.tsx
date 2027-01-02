"use client";

import * as React from "react";

import { FieldShell } from "@/components/form/field-shell";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AdminUser } from "@/features/auth/types";
import {
    CANCEL_BUTTON,
    CardFooter,
    FIELD,
    ProfileSection,
    SAVE_BUTTON,
} from "@/features/profile/components/ProfileBits";
import {
    PHOTO_MAX,
    PHOTO_TYPES,
    useProfilePhotoController,
} from "@/features/profile/hooks/useProfilePhotoController";
import { UserOutlineIcon } from "@/features/profile/icons";
import { splitName } from "@/features/profile/profileLabels";
import type { MyProfile } from "@/features/profile/types";
import { CloudUploadSolidIcon } from "@/features/training/icons";
import { cn } from "@/lib/utils";

const PHOTO_RULE = `PNG or JPG (max. ${PHOTO_MAX.width}x${PHOTO_MAX.height}px, ${PHOTO_MAX.megabytes}MB)`;

/** Who you are, which only an admin manager can change, and your photo. */
export function PersonalInfoSection({
    user,
    profile,
}: {
    user: AdminUser;
    /** Until it loads, the details from sign in show. */
    profile: MyProfile | undefined;
}) {
    const titleId = React.useId();
    const photo = useProfilePhotoController(
        user.id,
        profile ? profile.avatarUrl : user.avatarUrl,
    );
    const name = profile?.fullName ?? user.fullName;

    const save = (
        <Button
            className={SAVE_BUTTON}
            loading={photo.isLoading}
            onClick={() => void photo.save()}
        >
            Save Changes
        </Button>
    );

    return (
        <ProfileSection
            titleId={titleId}
            title="Personal Info"
            description="Update your photo"
            // The Figma leaves one more gap under this section.
            className="pb-5.25 [&>div:last-child]:shadow-xs"
        >
            <div className="grid gap-6 p-6 sm:grid-cols-2">
                <Details
                    name={name}
                    email={profile?.email ?? user.email}
                    role={profile?.roleName ?? user.role.name}
                />
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <div className="flex items-start gap-5">
                        <Photo name={name} url={photo.photoUrl} />
                        <PhotoDropArea
                            error={photo.error}
                            disabled={photo.isLoading}
                            onChoose={file => void photo.choose(file)}
                        />
                    </div>
                    <span role="status" className="sr-only">
                        {photo.draftName &&
                            `${photo.draftName} chosen. Save changes to keep it.`}
                    </span>
                </div>
            </div>
            <CardFooter>
                <Button
                    variant="secondary"
                    className={CANCEL_BUTTON}
                    disabled={photo.isLoading}
                    onClick={photo.cancel}
                >
                    Cancel
                </Button>
                {photo.draftName ? (
                    save
                ) : (
                    <DisabledReason reason="No changes yet">
                        {save}
                    </DisabledReason>
                )}
            </CardFooter>
        </ProfileSection>
    );
}

/** The same card with nothing to change, for a portal with no profile API. */
export function ReadOnlyInfoSection({ user }: { user: AdminUser }) {
    const titleId = React.useId();
    return (
        <ProfileSection
            titleId={titleId}
            title="Personal Info"
            description="Your details and role"
            className="[&>div:last-child]:shadow-xs"
        >
            <div className="grid gap-6 p-6 sm:grid-cols-2">
                <Details
                    name={user.fullName}
                    email={user.email}
                    role={user.role.name}
                />
                <Photo name={user.fullName} url={user.avatarUrl} />
                <p className="text-muted-foreground text-sm sm:col-span-2">
                    These details cannot be changed here yet. An admin who
                    manages access in your organisation can change your role.
                </p>
            </div>
        </ProfileSection>
    );
}

function Details({
    name,
    email,
    role,
}: {
    name: string;
    email: string;
    role: string;
}) {
    const { firstName, lastName } = splitName(name);
    return (
        <>
            <Detail label="First name" value={firstName} />
            <Detail label="Last name" value={lastName} />
            <Detail label="Email address" value={email.trim()} />
            <Detail label="Role" value={role} />
        </>
    );
}

function Photo({ name, url }: { name: string; url: string | null }) {
    if (url)
        return (
            <Avatar
                key={url}
                name={name}
                src={url}
                className="size-16 text-lg"
            />
        );
    return (
        <span className="border-border bg-muted text-sidebar-icon-soft flex size-16 shrink-0 items-center justify-center rounded-full border">
            <UserOutlineIcon />
            <span className="sr-only">No photo yet</span>
        </span>
    );
}

/** One detail that cannot be edited here. */
function Detail({ label, value }: { label: string; value: string }) {
    return (
        <FieldShell label={label} className={FIELD}>
            {a11y => <Input {...a11y} value={value} disabled readOnly />}
        </FieldShell>
    );
}

/** Click, drop or press Enter to choose an image. */
function PhotoDropArea({
    error,
    disabled,
    onChoose,
}: {
    error: string | null;
    disabled: boolean;
    onChoose: (file: File | undefined) => void;
}) {
    const errorId = React.useId();
    const [dragging, setDragging] = React.useState(false);

    return (
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div
                onDragOver={event => {
                    event.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={event => {
                    event.preventDefault();
                    setDragging(false);
                    onChoose(event.dataTransfer.files[0]);
                }}
                className={cn(
                    "border-neutral-border bg-muted outline-ring relative flex h-36 flex-col items-center justify-center gap-2.5 rounded-md border border-dashed px-4 text-center transition-colors",
                    "hover:border-input has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-solid",
                    dragging && "border-primary bg-brand-tint",
                    error && "border-danger",
                )}
            >
                <span className="bg-card text-sidebar-icon-strong flex size-16 shrink-0 items-center justify-center rounded-full">
                    <CloudUploadSolidIcon className="size-8" />
                </span>
                <span
                    aria-hidden="true"
                    className="flex flex-col gap-1 leading-[normal]"
                >
                    <span className="text-foreground text-sm leading-4.5 font-semibold">
                        Click to upload
                    </span>
                    <span className="text-muted-foreground text-xs leading-[normal]">
                        {PHOTO_RULE}
                    </span>
                </span>
                {/* Covers the area, so a click anywhere opens the picker. */}
                <input
                    type="file"
                    title=""
                    aria-label={`Upload a photo, ${PHOTO_RULE}`}
                    aria-describedby={error ? errorId : undefined}
                    aria-invalid={error ? true : undefined}
                    accept={PHOTO_TYPES.join(",")}
                    disabled={disabled}
                    onChange={event => {
                        onChoose(event.target.files?.[0]);
                        // So the same file can be picked again.
                        event.target.value = "";
                    }}
                    className="absolute inset-0 cursor-pointer opacity-0"
                />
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
        </div>
    );
}
