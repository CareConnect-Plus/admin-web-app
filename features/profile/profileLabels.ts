/** The API has one name; the first word is the first name (spec 0033). */
export function splitName(fullName: string) {
    const [firstName = "", ...rest] = fullName.trim().split(/\s+/);
    return { firstName, lastName: rest.join(" ") };
}

/** "helenadeyemi@brightcare.com" gives "h***i@brightcare.com". */
export function maskEmail(email: string) {
    const trimmed = email.trim();
    const at = trimmed.lastIndexOf("@");
    if (at < 1) return "your email";
    const name = trimmed.slice(0, at);
    // A one or two letter name would be given away in full.
    const last = name.length > 2 ? name.at(-1) : "";
    return `${name[0]}***${last}${trimmed.slice(at)}`;
}

/** 59 gives "00:59". */
export function formatCountdown(seconds: number) {
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}
