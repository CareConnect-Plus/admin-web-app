/**
 * Avatar initials (spec 0004): the first letter of the first and last words,
 * upper case. One word gives one letter; a blank name gives "?".
 */
export function initialsOf(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return "?";
    const first = words[0][0];
    const last = words.length > 1 ? words[words.length - 1][0] : "";
    return `${first}${last}`.toUpperCase();
}
