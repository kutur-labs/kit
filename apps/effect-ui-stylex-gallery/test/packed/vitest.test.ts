import { join } from "node:path";

import { describe, expect, inject, it } from "vitest";

import { run } from "../run.ts";

const consumer = inject("consumer");

const vitest = join(consumer, "node_modules/vitest/vitest.mjs");

const guard = (name: string) =>
  `StyleX did not compile ${name} in this Vite or Vitest run. Add effectUiStylex() from "@kutur-kit/effect-ui-stylex/vite" to the plugins of the config that ran it, vitest.config.ts included, in place of any other StyleX plugin.`;

describe("Vitest in an app that installed the packed packages", () => {
  // setup.ts writes the fourth, which loads every module of the installed theme.
  it("passes the app's tests, a Scene of the themed dialog among them, with effectUiStylex()", async () => {
    const { code, output } = await run(process.execPath, [vitest, "run"], consumer);

    expect(code, output).toBe(0);
    expect(output).toMatch(/Tests\s+4 passed \(4\)/);
  });

  // The themed dialog fails to draw where the installed theme and the app get two copies of
  // @effect/ui, which effectUiStylex() prevents by pre-bundling @effect/ui-kit's modules.
  it("audits the core README's dialog and the themed one as styled in browser mode, in each variation", async () => {
    const { code, output } = await run(
      process.execPath,
      [vitest, "run", "--config", "vitest.browser.config.ts"],
      consumer,
    );

    expect(code, output).toBe(0);
    expect(output).toMatch(/Tests\s+14 passed \(14\)/);
  });

  // src/tokens.test.ts imports the theme's tokens alone, so the theme's own guard reports there;
  // the other files import the core first.
  it("fails with each package's guard, which names the fix, without effectUiStylex()", async () => {
    const { code, output } = await run(
      process.execPath,
      [vitest, "run", "--config", "vitest.template.config.ts"],
      consumer,
    );

    expect(code).not.toBe(0);
    expect(output).toContain(guard("@kutur-kit/effect-ui-stylex"));
    expect(output).toContain(guard("@kutur-kit/effect-ui-stylex-theme"));
  });
});
