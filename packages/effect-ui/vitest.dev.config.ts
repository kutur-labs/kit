import { defineConfig } from "vitest/config";

// test/dev runs in Node: each test starts a dev server and opens its page in a browser, with a test
// file for each of the three. A run of its own, since Vitest does not hold a Node project back for
// the browser ones, and the browsers' polls time out beside it.
export default defineConfig({
  test: {
    include: ["test/dev/*.test.ts"],
    testTimeout: 60_000,
    // Between an edit and what the page draws, the file system reports the edit, the server compiles
    // it and the browser reads it, which takes a busy machine over the second Vitest waits.
    expect: { poll: { timeout: 20_000 } },
  },
});
