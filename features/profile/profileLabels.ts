/** The API has one name; the first word is the first name (spec 0033). */
export function splitName(fullName: string) {
    const [firstName = "", ...rest] = fullName.trim().split(/\s+/);
    return { firstName, lastName: rest.join(" ") };
}

/** 59 gives "00:59". */
export function formatCountdown(seconds: number) {
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}
