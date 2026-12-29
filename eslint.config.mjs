import coreVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
import {defineConfig} from "eslint/config";

export default defineConfig([
  ...coreVitals,
  ...typescript,
  {rules: {
    "@typescript-eslint/no-unused-vars": ["error", {
      argsIgnorePattern:"^_", varsIgnorePattern:"^_", caughtErrorsIgnorePattern:"^_"
    }]
  }}
]);
