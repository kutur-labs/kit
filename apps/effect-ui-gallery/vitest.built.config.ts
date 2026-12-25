import { defineConfig } from "vitest/config";

// test/built reads the production build in dist/, which the task `test:browser` depends on:
// the sizes of its stylesheet, its scripts and its pages, against their budgets. It also reads
// the audit's report, where the browser's tests before it kept one.
export default defineConfig({
  test: {
    include: ["test/built/*.test.ts"],
    testTimeout: 60_000,
  },
});
