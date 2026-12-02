import { join } from "node:path";

import { describe, expect, inject, it } from "vitest";

import { run } from "../run.ts";

const consumer = inject("consumer");

const vitest = join(consumer, "node_modules/vitest/vitest.mjs");

const guard =
  'StyleX did not compile @kutur-kit/effect-ui-stylex, or the package drawn with it, in this Vite or Vitest run. Add effectUiStylex() from "@kutur-kit/effect-ui-stylex/vite" to the plugins of the config that ran it, vitest.config.ts included, in place of any other StyleX plugin.';

describe("Vitest in an app that installed the packed packages", () => {
  // setup.ts writes the third, which loads every module of the installed components.
  it("passes the app's tests, a Scene of the drawn dialog among them, with effectUiStylex()", async () => {
    const { code, output } = await run(process.execPath, [vitest, "run"], consumer);

    expect(code, output).toBe(0);
    expect(output).toMatch(/Tests\s+3 passed \(3\)/);
  });

  // The drawn dialog fails to draw where the installed components and the app get two copies of
  // @effect/ui, which effectUiStylex() prevents by pre-bundling @effect/ui-kit's modules.
  it("audits an app's own dialog and the drawn one as styled in browser mode, in each variation", async () => {
    const { code, output } = await run(
      process.execPath,
      [vitest, "run", "--config", "vitest.browser.config.ts"],
      consumer,
    );

    expect(code, output).toBe(0);
    expect(output).toMatch(/Tests\s+14 passed \(14\)/);
  });

  // Every test file reaches the components' tokens, whose first import is the compile guard.
  it("fails with the compile guard, which names the fix, without effectUiStylex()", async () => {
    const { code, output } = await run(
      process.execPath,
      [vitest, "run", "--config", "vitest.template.config.ts"],
      consumer,
    );

    expect(code).not.toBe(0);
    expect(output).toContain(guard);
  });
});
