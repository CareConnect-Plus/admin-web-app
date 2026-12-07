/*
 * Saves the backend's OpenAPI document to lib/api/openapi.json (spec 0005,
 * AC-1). Run it with `yarn api:pull` when the backend ships, then run
 * `yarn api:types` and review the diff.
 *
 * Any failure prints the reason, exits with code 1, and leaves the old
 * snapshot untouched.
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const DEFAULT_URL =
    "https://srv592791.hstgr.cloud/careconnect/dev/connect-admin-service";
const TIMEOUT_MS = 30_000;

const base = (process.env.OPENAPI_URL || DEFAULT_URL).replace(/\/+$/, "");
const url = `${base}/v3/api-docs`;
const target = fileURLToPath(
    new URL("../lib/api/openapi.json", import.meta.url),
);

function fail(reason) {
    console.error(`[api:pull] ${reason}. The snapshot was not changed.`);
    process.exit(1);
}

let response;
try {
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
} catch (error) {
    const cause = error?.cause?.message ?? error?.message ?? String(error);
    fail(`Could not reach ${url}: ${cause}`);
}

if (response.status !== 200) {
    fail(`${url} answered ${response.status} ${response.statusText}`);
}

let doc;
try {
    doc = JSON.parse(await response.text());
} catch (error) {
    fail(`${url} did not return valid JSON (${error.message})`);
}

try {
    await writeFile(target, `${JSON.stringify(doc, null, 2)}\n`);
} catch (error) {
    fail(`Could not write ${target} (${error.message})`);
}

console.log(`[api:pull] Saved ${url} to lib/api/openapi.json`);
