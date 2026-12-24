import { defineConfig, globalIgnores } from "eslint/config"
import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"

/** Keeps imports one-way: app -> features -> infrastructure and shared. */
const forbidImports = (files, layers) => ({
  files: [files],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            regex: `^(@|(\\.\\./)+)/?(${layers.join("|")})(/|$)`,
            message: "Imports go app -> features -> infrastructure/shared.",
          },
        ],
      },
    ],
  },
})

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Code the React Compiler gives up on still works, but redraws every time:
    // one such hook made every table redraw before a dialog could open.
    rules: { "react-hooks/todo": "error" },
  },
  forbidImports("src/features/**", ["app"]),
  {
    // Last match wins per rule, so this repeats the features rule above.
    files: ["src/features/*/{components,hooks}/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(@|(\\.\\./)+)/?app(/|$)",
              message: "Imports go app -> features -> infrastructure/shared.",
            },
            {
              regex: "(^|/)(repositories|services)(/|$)",
              message: "Screens and hooks call the feature's actions.",
            },
          ],
        },
      ],
    },
  },
  forbidImports("src/infrastructure/**", ["app", "features", "shared"]),
  forbidImports("src/shared/**", ["app", "features", "infrastructure"]),
  globalIgnores([
    ".next/**",
    ".open-next/**",
    ".wrangler/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
])
