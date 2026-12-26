import globals from "globals";
export default [
  { ignores: ["build/**", "dist/**"] },
  {
    files: ["src/**/*.js", "scripts/**/*.mjs", "test/**/*.mjs", "ops/**/*.mjs"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      "no-undef": "error",
      "no-unused-vars": [
        "error",
        { args: "all", argsIgnorePattern: "^_", caughtErrors: "none" },
      ],
      "no-shadow": "error",
      "no-import-assign": "error",
      "no-unreachable": "error",
      "no-useless-return": "error",
      "no-useless-assignment": "error",
      "no-dupe-keys": "error",
      "no-dupe-else-if": "error",
      "no-duplicate-case": "error",
      "no-duplicate-imports": "error",
    },
  },
  {
    files: ["src/domain/**/*.js"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["../browser/*", "../ui/*", "../server/*"] },
      ],
      "no-restricted-globals": ["error", "document", "window", "localStorage"],
    },
  },
  {
    files: ["src/server/**/*.js"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["../browser/*", "../ui/*"] },
      ],
      "no-restricted-globals": ["error", "document", "window", "localStorage"],
    },
  },
];
