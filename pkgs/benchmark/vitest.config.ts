import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/poc/examples/*/example.ts"],
    environment: "node",
    globals: true,
    setupFiles: [],

    // Display paths in the context of the monorepo
    root: import.meta.dirname + "/../..",
    dir: import.meta.dirname,
    // Ignore packages without tests
    passWithNoTests: true,
  },
});
