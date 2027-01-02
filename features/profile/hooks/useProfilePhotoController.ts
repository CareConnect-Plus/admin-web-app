"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { setAvatarUrl } from "@/features/auth/reducer/authSlice";
import {
    profileMutations,
    readProfile,
} from "@/features/profile/api/profileQueries";
import { notify } from "@/lib/notify";
import { sendOnce } from "@/lib/saving";
import { useAppDispatch } from "@/redux/hook";

export const PHOTO_TYPES = ["image/png", "image/jpeg"];
/** The server's limits; the Figma writes the first two under "Click to upload". */
export const PHOTO_MAX = { width: 800, height: 400, megabytes: 2 };

type Photo = { url: string; file: File };

function readAsDataUrl(file: File) {
    return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}

/** Resolves to a message when the file cannot be the photo. */
async function readPhoto(
    file: File,
): Promise<{ photo: Photo } | { error: string }> {
    if (!PHOTO_TYPES.includes(file.type)) {
        return { error: `${file.name} is not a PNG or JPG image` };
    }
    if (file.size > PHOTO_MAX.megabytes * 1024 * 1024) {
        return {
            error: `${file.name} is too large. Use an image up to ${PHOTO_MAX.megabytes}MB`,
        };
    }
    try {
        const url = await readAsDataUrl(file);
        const image = new Image();
        image.src = url;
        await image.decode();
        if (
            image.naturalWidth > PHOTO_MAX.width ||
            image.naturalHeight > PHOTO_MAX.height
        ) {
            return {
                error: `${file.name} is ${image.naturalWidth}x${image.naturalHeight}px. Use an image up to ${PHOTO_MAX.width}x${PHOTO_MAX.height}px`,
            };
        }
        return { photo: { url, file } };
    } catch {
        return { error: `${file.name} could not be read. Try another image` };
    }
}

/**
 * The admin's photo (spec 0033 AC-3): a chosen image is a preview until it is
 * saved, and a saved one shows in the header too.
 */
export function useProfilePhotoController(
    userId: string,
    savedUrl: string | null,
) {
    const dispatch = useAppDispatch();
    const queryClient = useQueryClient();
    const uploading = useMutation(profileMutations.uploadPhoto(queryClient));
    const isLoading = uploading.isPending;
    const [draft, setDraft] = React.useState<Photo | null>(null);
    const [error, setError] = React.useState<string | null>(null);
    // Only the latest choice counts, however long each file takes to read.
    const latest = React.useRef(0);

    const choose = async (file: File | undefined) => {
        if (!file || isLoading) return;
        const turn = ++latest.current;
        const result = await readPhoto(file);
        if (turn !== latest.current) return;
        if ("error" in result) {
            setError(result.error);
            return;
        }
        setError(null);
        setDraft(result.photo);
    };

    const cancel = () => {
        latest.current++;
        setDraft(null);
        setError(null);
    };

    const save = async () => {
        if (!draft || isLoading) return;
        latest.current++;
        setError(null);
        const result = await sendOnce(
            async () => {
                const { avatarUrl } = await uploading.mutateAsync(draft.file);
                // Here too, as the admin may have left the page by now.
                dispatch(setAvatarUrl({ userId, avatarUrl }));
            },
            // It may have been saved: show the same photo here and in the header.
            async () => {
                const profile = await readProfile(queryClient);
                if (profile)
                    dispatch(
                        setAvatarUrl({ userId, avatarUrl: profile.avatarUrl }),
                    );
            },
            {
                onLost: () =>
                    setError(
                        "We could not confirm your photo was saved. Try again",
                    ),
            },
        );
        if (result === "kept") return;
        if (result !== "saved") {
            setError(result.refused);
            return;
        }
        setDraft(null);
        notify.success("Profile photo updated");
    };

    return {
        photoUrl: draft?.url ?? savedUrl,
        /** The chosen file's name, until it is saved. */
        draftName: draft?.file.name ?? null,
        error,
        isLoading,
        choose,
        cancel,
        save,
    };
}
