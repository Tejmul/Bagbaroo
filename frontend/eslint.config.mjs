import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "react/no-danger": "error",
      "no-eval": "error",
      "no-implied-eval": "error",
      // Tokens live in memory only (SECURITY.md section 3).
      "no-restricted-globals": [
        "error",
        { name: "localStorage", message: "Nothing is kept in web storage." },
        { name: "sessionStorage", message: "Nothing is kept in web storage." },
      ],
      "no-restricted-properties": [
        "error",
        { object: "window", property: "localStorage" },
        { object: "window", property: "sessionStorage" },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "AssignmentExpression > MemberExpression[property.name=/^(innerHTML|outerHTML)$/]",
          message: "Never build HTML from text.",
        },
      ],
    },
  },
  {
    // Pages and features talk to the API through lib/api, never with fetch.
    files: ["src/{app,components,features}/**/*.{ts,tsx}"],
    ignores: ["src/features/files/upload.ts"],
    rules: {
      "no-restricted-globals": ["error", "localStorage", "sessionStorage", { name: "fetch", message: "Use lib/api." }],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/lib/api/schema.d.ts",
    "test-results/**",
    "playwright-report/**",
  ]),
]);

export default eslintConfig;
