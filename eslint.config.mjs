import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import jsxA11y from "eslint-plugin-jsx-a11y";

const eslintConfig = defineConfig([
    ...nextVitals,
    ...nextTs,
    // jsx-a11y recommended rules. eslint-config-next already declares the
    // plugin, so take only the rules and settings, not the plugin again.
    {
        files: ["**/*.{js,jsx,mjs,ts,tsx}"],
        rules: jsxA11y.flatConfigs.recommended.rules,
        settings: {
            "jsx-a11y": {
                // Kit components that render a native element, so the rules
                // check them like the element they become.
                components: {
                    Button: "button",
                    SubmitButton: "button",
                    Input: "input",
                    Textarea: "textarea",
                    OtpSlot: "input",
                    ComboboxInput: "input",
                    SelectTrigger: "button",
                    Link: "a",
                },
            },
        },
    },
    // Override default ignores of eslint-config-next.
    globalIgnores([
        // Default ignores of eslint-config-next:
        ".next/**",
        "out/**",
        "build/**",
        "next-env.d.ts",
        // Generated from lib/api/openapi.json by `yarn api:types` (spec 0005).
        "lib/api/openapi.d.ts",
    ]),
]);

export default eslintConfig;
