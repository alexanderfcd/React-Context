import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  // Build output.
  { ignores: ["*.d.ts", "coverage/", ...["context", "create-context", "index", "scope", "selection", "types"].map((name) => `${name}.js`)] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["src/**"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
    },
  },
  {
    files: ["**/*.cjs", "bench/**"],
    languageOptions: {
      globals: { module: "writable", console: "readonly", process: "readonly", performance: "readonly" },
    },
  },
);
