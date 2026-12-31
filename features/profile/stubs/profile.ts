/** One place the admin is signed in, or was. */
export type SignInRecord = {
    id: string;
    device: string;
    location: string;
    at: string;
    /** The session this page is open in. */
    current: boolean;
};

export type ProfileSettings = {
    /** ASSUMED: the contract has no photo yet. */
    photoUrl: string | null;
    /** ASSUMED: the contract has no such setting yet. */
    emailAuthentication: boolean;
    signIns: SignInRecord[];
};

/** STUB: the Figma's profile (node 4642:177017), until its endpoints exist. */
export const PROFILE_SETTINGS_STUB: ProfileSettings = {
    photoUrl: null, // STUB:
    emailAuthentication: false, // STUB:
    signIns: [
        {
            id: "signin-2", // STUB:
            device: "2024 MacBook Pro 14-inch", // STUB:
            location: "Lagos, Nigeria", // STUB:
            at: "2026-12-30T10:40:00+01:00", // STUB:
            current: true, // STUB:
        },
        {
            id: "signin-1", // STUB:
            device: "2024 MacBook Pro 14-inch", // STUB:
            location: "Lagos, Nigeria", // STUB:
            at: "2026-12-22T10:40:00+01:00", // STUB:
            current: false, // STUB:
        },
    ],
};

/** STUB: the one code that is refused, so the error can be seen. */
const WRONG_CODE_STUB = "000000";

/** STUB: stands in for every profile request. */
const respond = () => new Promise<void>(resolve => setTimeout(resolve, 800));

/** STUB: rejects a wrong code, as the verify request will. */
export async function verifyCodeStub(code: string) {
    await respond(); // STUB:
    if (code === WRONG_CODE_STUB) throw new Error("CODE_INVALID"); // STUB:
}

export const savePhotoStub = respond; // STUB:
export const changePasswordStub = respond; // STUB:
export const sendCodeStub = respond; // STUB:
