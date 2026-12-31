"use client";

import * as React from "react";

import { savePhotoStub } from "@/features/profile/stubs/profile";
import { notify } from "@/lib/notify";

export const PHOTO_TYPES = ["image/png", "image/jpeg"];
/** The limit the Figma writes under "Click to upload". */
export const PHOTO_MAX = { width: 800, height: 400 };

type Photo = { url: string; name: string };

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
        return { photo: { url, name: file.name } };
    } catch {
        return { error: `${file.name} could not be read. Try another image` };
    }
}

/**
 * The admin's photo (spec 0033 AC-3): a chosen image is a preview until it is
 * saved. UI only: a saved photo is kept on this page until the endpoint exists.
 */
export function useProfilePhotoController(initialUrl: string | null) {
    const [savedUrl, setSavedUrl] = React.useState(initialUrl);
    const [draft, setDraft] = React.useState<Photo | null>(null);
    const [error, setError] = React.useState<string | null>(null);
    const [isLoading, setIsLoading] = React.useState(false);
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
        setIsLoading(true);
        await savePhotoStub(); // STUB: becomes the photo upload mutation.
        setSavedUrl(draft.url); // STUB:
        setDraft(null);
        setError(null);
        setIsLoading(false);
        notify.success("Profile photo updated");
    };

    return {
        photoUrl: draft?.url ?? savedUrl,
        /** The chosen file's name, until it is saved. */
        draftName: draft?.name ?? null,
        error,
        isLoading,
        choose,
        cancel,
        save,
    };
}
