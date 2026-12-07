import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
