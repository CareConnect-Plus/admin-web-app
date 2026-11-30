#!/usr/bin/env node
/**
 * Checks every allowed colour pair in design/contrast-pairs.json against its
 * WCAG 2.2 minimum. Token names are resolved from app/globals.css, so the pairs
 * file always tests the real tokens. Exits 1 when any pair fails or a token
 * cannot be resolved. Runs as part of `yarn lint`.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(resolve(root, "app/globals.css"), "utf8");
const { pairs } = JSON.parse(
    readFileSync(resolve(root, "design/contrast-pairs.json"), "utf8"),
);

// Collect every custom property declaration. Strip comments first.
const vars = new Map();
const declaration = /(--[\w-]+)\s*:\s*([^;]+);/g;
for (const [, name, value] of css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .matchAll(declaration)) {
    // @theme inline registrations (--color-x: var(--x)) would shadow the raw
    // palette for the same name, so the first literal or :root value wins.
    if (!vars.has(name) || /^#/.test(value.trim()))
        vars.set(name, value.trim());
}

function resolveColor(ref, seen = new Set()) {
    if (/^#[0-9a-f]{3,8}$/i.test(ref)) return ref;
    const name = ref.startsWith("--") ? ref : `--${ref}`;
    if (seen.has(name)) throw new Error(`token cycle at ${name}`);
    seen.add(name);
    const value = vars.get(name);
    if (!value) throw new Error(`unknown token ${ref}`);
    const inner = value.match(/^var\((--[\w-]+)\)$/);
    if (inner) return resolveColor(inner[1], seen);
    if (/^#[0-9a-f]{3,8}$/i.test(value)) return value;
    throw new Error(`token ${ref} is not a hex colour (${value})`);
}

function toRgb(hex) {
    let h = hex.slice(1);
    if (h.length === 3) h = [...h].map(c => c + c).join("");
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}

function layer(bg) {
    if (typeof bg === "string") return toRgb(resolveColor(bg));
    const top = toRgb(resolveColor(bg.color));
    const under = layer(bg.over);
    return top.map((c, i) => c * bg.alpha + under[i] * (1 - bg.alpha));
}

function luminance(rgb) {
    const [r, g, b] = rgb.map(v => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a, b) {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

const label = bg =>
    typeof bg === "string"
        ? bg
        : `${bg.color} at ${bg.alpha * 100}% over ${label(bg.over)}`;

let failures = 0;
for (const pair of pairs) {
    const name = `${pair.fg} on ${label(pair.bg)}`;
    try {
        const value = ratio(layer(pair.fg), layer(pair.bg));
        if (value + 1e-9 < pair.min) {
            failures += 1;
            console.error(
                `  fail  ${name}: ${value.toFixed(2)} (needs ${pair.min}) ${pair.use ?? ""}`,
            );
        }
    } catch (error) {
        failures += 1;
        console.error(`  fail  ${name}: ${error.message}`);
    }
}

if (failures > 0) {
    console.error(
        `\nContrast check: ${failures} of ${pairs.length} pairs fail WCAG 2.2 AA.`,
    );
    process.exit(1);
}
console.log(`Contrast check: all ${pairs.length} pairs pass WCAG 2.2 AA.`);
