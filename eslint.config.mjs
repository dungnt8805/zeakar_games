import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Build output, local state, and static files served as they are (games, policy scripts).
    "dist/**",
    ".vinext/**",
    ".wrangler/**",
    ".cache/**",
    "public/**",
    "legacy/**",
    "release/**",
    ".claude/**",
  ]),
]);

export default eslintConfig;
