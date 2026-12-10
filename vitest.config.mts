import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The app's "@/..." imports (tsconfig paths), so route handlers can be tested as they are.
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  test: {
    // Unit tests only. Playwright specs under e2e/ are not Vitest's.
    include: ["lib/**/*.test.ts", "tests/site/**/*.test.ts"],
  },
});
