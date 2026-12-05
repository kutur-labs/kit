// The plugin's options are held where the plugin is made: a value that is not what an option
// is fails the config with the option's name, before Vite transforms a module.
import { describe, expect, it } from "vitest";

import { strictCss } from "../../src/Vite.ts";
import { said } from "../thrown.ts";
import { untyped } from "../untyped.ts";

const plugin = untyped(strictCss);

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
      'strict-css: the plugin has no option "authorings". Its options are include, always, names, libraries, authoring.',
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
      }).name,
    ).toBe("strict-css");
    expect(said(() => plugin({ names: "hash", authoring: undefined }))).toBe("nothing");
  });
});
