import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Unit tests only. Playwright specs under e2e/ are not Vitest's.
    include: ["lib/**/*.test.ts", "tests/site/**/*.test.ts"],
  },
});
