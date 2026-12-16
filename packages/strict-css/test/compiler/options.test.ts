// The plugin's options are held where the plugin is made: a value that is not what an option
// is fails the config with the option's name, before Vite transforms a module.
import { afterEach, describe, expect, it } from "vitest";

import { holdTo } from "../../src/internal/baseline.ts";
import * as Look from "../../src/Look.ts";
import { strictCss } from "../../src/Vite.ts";
import { said } from "../thrown.ts";
import { untyped } from "../untyped.ts";

const plugin = untyped(strictCss);

// The option `engines` is the baseline of every look made after the plugin: what the plugin
// compiles. A plugin made without it takes what any engine reads.
describe("strictCss with a baseline", () => {
  const make = untyped(Look.make);

  afterEach(() => {
    holdTo(0);
  });

  it("refuses a key fewer engines read, and a plugin without the option takes it again", () => {
    strictCss({ engines: 3 });

    expect(said(() => make({ baselineSource: "first" }))).toBe(
      'Look.make: the key "baselineSource" is not taken. Chromium and Firefox alone read it, and this build takes what 3 of the 3 engines read: the option engines.',
    );

    strictCss({ engines: 2 });

    expect(said(() => make({ baselineSource: "first" }))).toBe("nothing");
    expect(said(() => make({ animationTrigger: "none" }))).toMatch(/Chromium alone reads it/);

    strictCss();

    expect(said(() => make({ animationTrigger: "none" }))).toBe("nothing");
  });
});

describe("strictCss", () => {
  it.each([
    [
      "a list of expressions for authoring",
      { authoring: [/\.helper\.ts$/, /\.fixture\.ts$/] },
      "strict-css: the option authoring is one RegExp, tested against a file's path: several are joined with | in one expression, and was given [/\\.helper\\.ts$/,/\\.fixture\\.ts$/].",
    ],
    [
      "a text for include",
      { include: "*.css.ts" },
      'strict-css: the option include is one RegExp, tested against a file\'s path, and was given "*.css.ts".',
    ],
    [
      "one path for always",
      { always: "src/page.css.ts" },
      'strict-css: the option always is a list of paths from the root, and was given "src/page.css.ts".',
    ],
    [
      "a naming that is none",
      { names: "long" },
      'strict-css: the option names is "hash", "short", or { prefix, avoid, from }: two texts and a list of class names, and was given "long".',
    ],
    [
      "a list of classes to avoid that holds no text",
      { names: { avoid: [1] } },
      'strict-css: the option names is "hash", "short", or { prefix, avoid, from }: two texts and a list of class names, and was given {"avoid":[1]}.',
    ],
    [
      "a library that is no name",
      { libraries: [{ name: "kit" }] },
      'strict-css: the option libraries is a list of package names, and was given [{"name":"kit"}].',
    ],
    [
      "an option it does not have",
      { authorings: /x/ },
      'strict-css: the plugin has no option "authorings". Its options are include, always, names, libraries, authoring, engines, schemes.',
    ],
    [
      "a baseline of more engines than were asked",
      { engines: 4 },
      "strict-css: the option engines is 1, 2 or 3: how many engines must read a key, and was given 4.",
    ],
    [
      "one scheme twice",
      { schemes: ["light", "light"] },
      'strict-css: the option schemes is ["light"], ["dark"] or ["light", "dark"]: the schemes the app draws, and was given ["light","light"].',
    ],
    [
      "both schemes in the order the command does not take",
      { schemes: ["dark", "light"] },
      'strict-css: the option schemes is ["light"], ["dark"] or ["light", "dark"]: the schemes the app draws, and was given ["dark","light"].',
    ],
    [
      "no scheme",
      { schemes: [] },
      'strict-css: the option schemes is ["light"], ["dark"] or ["light", "dark"]: the schemes the app draws, and was given [].',
    ],
    [
      "a scheme as text",
      { schemes: "dark" },
      'strict-css: the option schemes is ["light"], ["dark"] or ["light", "dark"]: the schemes the app draws, and was given "dark".',
    ],
  ])("refuses %s, by the option's name", (_, options, sentence) => {
    expect(said(() => plugin(options))).toBe(sentence);
  });

  it("takes every option as its type says, and from JavaScript an option given as undefined", () => {
    expect(
      strictCss({
        include: /\.styles\.ts$/,
        always: ["src/page.css.ts"],
        names: { prefix: "app", avoid: ["a0"], from: "dist/client/.vite/strict-css.json" },
        libraries: ["@acme/kit"],
        authoring: /\.(?:test|helper)\.ts$/,
        schemes: ["light", "dark"],
      }).name,
    ).toBe("strict-css");
    expect(said(() => plugin({ names: "hash", authoring: undefined }))).toBe("nothing");
  });
});
