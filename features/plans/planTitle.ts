/** "Enterprise" reads as "Enterprise plan" on its card. */
export function planTitle(name: string) {
    return /\bplan$/i.test(name) ? name : `${name} plan`;
}
