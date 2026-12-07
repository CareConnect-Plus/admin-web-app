// @vitest-environment node
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, expectTypeOf, it } from "vitest";

import type { Portal } from "@/lib/api/types";

import { PORTAL_LABELS } from "./portals";

// covers: spec 0005 AC-11 (Portal uses the wire values everywhere)

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

async function sourceFiles(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const nested = await Promise.all(
        entries.map(entry => {
            const path = join(dir, entry.name);
            if (entry.isDirectory()) return sourceFiles(path);
            return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
        }),
    );
    return nested.flat();
}

describe("PORTAL_LABELS", () => {
    it("is keyed by the wire portal values", () => {
        expect(Object.keys(PORTAL_LABELS).sort()).toEqual([
            "PLATFORM",
            "TENANT",
        ]);
        expectTypeOf<keyof typeof PORTAL_LABELS>().toEqualTypeOf<Portal>();
    });

    it("labels each portal for display", () => {
        expect(PORTAL_LABELS.PLATFORM).toBe("Platform");
        expect(PORTAL_LABELS.TENANT).toBe("Tenant");
    });
});

describe("portal values in code", () => {
    it("never uses the old lowercase portal strings", async () => {
        const files = (
            await Promise.all(
                ["app", "features", "components"].map(dir =>
                    sourceFiles(join(ROOT, dir)),
                ),
            )
        ).flat();
        const oldValue = /["'](platform|tenant)["']/;

        const offenders: string[] = [];
        for (const file of files) {
            const lines = (await readFile(file, "utf8")).split("\n");
            lines.forEach((line, i) => {
                if (oldValue.test(line)) {
                    offenders.push(`${relative(ROOT, file)}:${i + 1}`);
                }
            });
        }

        expect(files.length).toBeGreaterThan(0);
        expect(offenders).toEqual([]);
    });
});
