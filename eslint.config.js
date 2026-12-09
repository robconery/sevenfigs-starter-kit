import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default tseslint.config(
  {
    ignores: ["node_modules", "dist", ".next", ".vinext", ".cloudflare", ".wrangler", "migrations/meta", "next-env.d.ts", ".claude"],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ["**/*.{ts,tsx,js,mjs}"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    files: ["src/**/*.tsx"],
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    // Hexagonal-lite: core is pure. No I/O, framework or UI imports.
    files: ["src/core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["drizzle-orm", "drizzle-orm/*"], message: "core is pure: Drizzle lives in src/adapters/d1." },
            { group: ["cloudflare:*", "cf", "cf/*", "@cloudflare/*"], message: "core is pure: Cloudflare lives in adapters and wiring." },
            { group: ["react", "react/*", "react-dom", "react-dom/*"], message: "core is pure: UI lives in src/app." },
            { group: ["vinext", "vinext/*", "next", "next/*"], message: "core is pure: the framework lives in src/app." },
            { group: ["node:*", "fs", "path", "child_process", "http", "https", "os", "crypto"], message: "core is pure: ask for a port instead." },
            { group: ["**/adapters/**", "**/app/**", "**/db/**", "**/wiring"], message: "core depends on nothing outside core." },
          ],
        },
      ],
    },
  },
);
