import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
    },
    test: {
        environment: "jsdom",
        setupFiles: ["./vitest.setup.ts"],
        include: ["**/*.test.{ts,tsx}"],
        exclude: ["**/node_modules/**", ".next/**", ".claude/**"],
        css: false,
        // Spec 0006 AC-22: a test base URL, every group mocked
        // (NEXT_PUBLIC_API_REAL stays unset), and no mock latency.
        env: {
            NEXT_PUBLIC_API_BASE_URL: "http://api.test/admin-service",
            NEXT_PUBLIC_MOCK_LATENCY_MS: "0",
        },
    },
});
