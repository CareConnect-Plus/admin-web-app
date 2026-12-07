// @vitest-environment node
import { execFile } from "node:child_process";
import {
    copyFile,
    mkdir,
    mkdtemp,
    readFile,
    rm,
    writeFile,
} from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from "vitest";

// covers: spec 0005 AC-1 (contract snapshot, `yarn api:pull`, `yarn api:types`)

const run = promisify(execFile);
const ROOT = fileURLToPath(new URL("../", import.meta.url));
const SCRIPT = join(ROOT, "scripts/pull-openapi.mjs");
const OLD_SNAPSHOT = '{\n  "old": true\n}\n';

/** What the local server answers on /v3/api-docs. */
let reply: { status: number; body: string } = { status: 200, body: "{}" };
let requestedPath = "";
let server: Server;
let baseUrl = "";

beforeAll(async () => {
    server = createServer((req, res) => {
        requestedPath = req.url ?? "";
        res.writeHead(reply.status, { "Content-Type": "application/json" });
        res.end(reply.body);
    });
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
    await new Promise(resolve => server.close(resolve));
});

/**
 * The script writes to `../lib/api/openapi.json` beside itself, so each test
 * runs a copy inside a temp folder and the real snapshot is never touched.
 */
let sandbox = "";
let snapshotPath = "";

beforeEach(async () => {
    sandbox = await mkdtemp(join(tmpdir(), "pull-openapi-"));
    await mkdir(join(sandbox, "scripts"));
    await mkdir(join(sandbox, "lib/api"), { recursive: true });
    await copyFile(SCRIPT, join(sandbox, "scripts/pull-openapi.mjs"));
    snapshotPath = join(sandbox, "lib/api/openapi.json");
    await writeFile(snapshotPath, OLD_SNAPSHOT);
    requestedPath = "";
});

afterEach(async () => {
    await rm(sandbox, { recursive: true, force: true });
});

async function pull(openapiUrl: string) {
    try {
        const { stdout, stderr } = await run(
            process.execPath,
            [join(sandbox, "scripts/pull-openapi.mjs")],
            { env: { ...process.env, OPENAPI_URL: openapiUrl } },
        );
        return { code: 0, stdout, stderr };
    } catch (error) {
        const e = error as { code: number; stdout: string; stderr: string };
        return { code: e.code, stdout: e.stdout, stderr: e.stderr };
    }
}

describe("yarn api:pull", () => {
    it("saves the document as 2 space JSON with a trailing newline", async () => {
        reply = {
            status: 200,
            body: '{"openapi":"3.1.0","info":{"title":"x"}}',
        };

        const result = await pull(baseUrl);

        expect(result.code).toBe(0);
        expect(requestedPath).toBe("/v3/api-docs");
        expect(await readFile(snapshotPath, "utf8")).toBe(
            '{\n  "openapi": "3.1.0",\n  "info": {\n    "title": "x"\n  }\n}\n',
        );
    });

    it("keeps the server's key order instead of sorting", async () => {
        reply = { status: 200, body: '{"zeta":1,"alpha":2}' };

        await pull(baseUrl);

        const saved = await readFile(snapshotPath, "utf8");
        expect(saved.indexOf('"zeta"')).toBeLessThan(saved.indexOf('"alpha"'));
    });

    it("drops trailing slashes from OPENAPI_URL", async () => {
        reply = { status: 200, body: "{}" };

        await pull(`${baseUrl}///`);

        expect(requestedPath).toBe("/v3/api-docs");
    });

    it("fails with exit 1 and keeps the old snapshot on a non 200 answer", async () => {
        reply = { status: 503, body: '{"error":"down"}' };

        const result = await pull(baseUrl);

        expect(result.code).toBe(1);
        expect(result.stderr).toContain("503");
        expect(result.stderr).toContain("The snapshot was not changed");
        expect(await readFile(snapshotPath, "utf8")).toBe(OLD_SNAPSHOT);
    });

    it("fails with exit 1 and keeps the old snapshot on invalid JSON", async () => {
        reply = { status: 200, body: "<html>login page</html>" };

        const result = await pull(baseUrl);

        expect(result.code).toBe(1);
        expect(result.stderr).toContain("did not return valid JSON");
        expect(await readFile(snapshotPath, "utf8")).toBe(OLD_SNAPSHOT);
    });

    it("fails with exit 1 and keeps the old snapshot when the server is unreachable", async () => {
        // Port 9 on localhost has nothing listening, so the connection is refused.
        const result = await pull("http://127.0.0.1:9");

        expect(result.code).toBe(1);
        expect(result.stderr).toContain(
            "Could not reach http://127.0.0.1:9/v3/api-docs",
        );
        expect(await readFile(snapshotPath, "utf8")).toBe(OLD_SNAPSHOT);
    });
});

describe("yarn api:types", () => {
    it("regenerates exactly the committed openapi.d.ts from the snapshot", async () => {
        const out = join(sandbox, "openapi.d.ts");

        await run(join(ROOT, "node_modules/.bin/openapi-typescript"), [
            join(ROOT, "lib/api/openapi.json"),
            "-o",
            out,
        ]);

        expect(await readFile(out, "utf8")).toBe(
            await readFile(join(ROOT, "lib/api/openapi.d.ts"), "utf8"),
        );
    });
});

describe("contract wiring", () => {
    it("defines both scripts exactly as the spec says", async () => {
        const pkg = JSON.parse(
            await readFile(join(ROOT, "package.json"), "utf8"),
        );

        expect(pkg.scripts["api:pull"]).toBe("node scripts/pull-openapi.mjs");
        expect(pkg.scripts["api:types"]).toBe(
            "openapi-typescript lib/api/openapi.json -o lib/api/openapi.d.ts",
        );
        expect(pkg.devDependencies["openapi-typescript"]).toMatch(/^\^?7/);
    });

    it("keeps Prettier off the snapshot and the generated types", async () => {
        const lines = (await readFile(join(ROOT, ".prettierignore"), "utf8"))
            .split("\n")
            .map(line => line.trim());

        expect(lines).toContain("lib/api/openapi.json");
        expect(lines).toContain("lib/api/openapi.d.ts");
    });

    it("keeps ESLint off the generated types", async () => {
        const config = await readFile(join(ROOT, "eslint.config.mjs"), "utf8");

        expect(config).toContain('"lib/api/openapi.d.ts"');
    });
});
