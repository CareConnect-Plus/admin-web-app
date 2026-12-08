import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    // React Compiler memoizes components and hooks at build time, so plain
    // code replaces manual useMemo, useCallback, and memo. Turbopack only
    // runs it on files with JSX or hooks.
    reactCompiler: true,
    turbopack: {
        resolveAlias: {
            // MSW's browser entry has no Node build. Server bundles get a
            // stub; the worker only ever starts in the browser (spec 0006).
            "msw/browser": {
                browser: "./node_modules/msw/lib/browser/index.js",
                default: "./mocks/browser.server.ts",
            },
        },
    },
    // `yarn build` uses webpack: Turbopack stalls on Hostinger's shared
    // hosting build limits and is killed with no error. Same stub as above.
    webpack: (config, { isServer }) => {
        if (isServer) {
            config.resolve.alias["msw/browser$"] = path.resolve(
                "mocks/browser.server.ts",
            );
        }
        return config;
    },
    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "*",
                pathname: "**",
            },
            {
                protocol: "http",
                hostname: "*",
                pathname: "**",
            },
        ],
    },
};

export default nextConfig;
