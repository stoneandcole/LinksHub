import { loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";
import { VITEST_TEST_TIMEOUT_MS } from "./lib/constants/misc";

export default defineConfig({
  plugins: [tsconfigPaths()],
  // Lets tests render .tsx components (tsconfig keeps JSX for Next.js)
  esbuild: { jsx: "automatic" },
  test: {
    dir: "./tests",
    reporters: ["verbose"],
    globals: true,
    testTimeout: VITEST_TEST_TIMEOUT_MS,
    env: loadEnv("", process.cwd(), ""),
    setupFiles: ["./tests/setupTests.ts"],
  },
});
