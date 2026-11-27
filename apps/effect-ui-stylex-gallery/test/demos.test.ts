// Every component the theme styles has a page, or waits in `notYet`: the registry in
// src/demos/index.ts, the files beside it and the theme's modules name the same components.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import * as demos from "../src/demos/index.ts";
import { slugOf } from "../src/pages.ts";

const filesIn = (directory: URL) =>
  readdirSync(directory)
    .filter((file) => file.endsWith(".ts"))
    .map((file) => file.slice(0, -".ts".length))
    .sort();

// The core's barrel as text: each namespace with the file it is in, which is also the name of the
// theme's module for it and of its demo's file.
const components = [
  ...readFileSync(
    fileURLToPath(import.meta.resolve("@kutur-kit/effect-ui-stylex")),
    "utf8",
  ).matchAll(/^export \* as (\w+)Style from "\.\/([\w-]+)-style\.ts";$/gm),
].map(([, name = "", file = ""]) => ({ name, file }));

const theme = new URL("../../../packages/effect-ui-stylex-theme/src/", import.meta.url);

// The names of the components the theme has a module for.
const themed = components.flatMap(({ name, file }) =>
  existsSync(new URL(`${file}.ts`, theme)) ? [name] : [],
);

// The components with no demo yet: none. A component the theme gains a module for goes here until
// its demo is written: the file in src/demos/, its line in src/demos/index.ts and its browser test.
const notYet: ReadonlyArray<string> = [];

const registered = Object.keys(demos).sort();

describe("the gallery's demos", () => {
  it("reads the core's components, the theme's among them", () => {
    expect(components.length).toBeGreaterThan(40);
    expect(themed).toContain("Button");
  });

  it("has a demo for every component the theme styles, or its name in notYet", () => {
    expect(
      themed.filter((name) => !registered.includes(name) && !notYet.includes(name)),
      "Write src/demos/<name>.ts for each, add its line to src/demos/index.ts, or list it in notYet.",
    ).toEqual([]);
  });

  it("lists in notYet only components that still have no demo", () => {
    expect(
      notYet.filter((name) => registered.includes(name)),
      "Delete these from notYet: each has a demo now.",
    ).toEqual([]);
    expect(
      notYet.filter((name) => !components.some((component) => component.name === name)),
      "These name no component of @kutur-kit/effect-ui-stylex.",
    ).toEqual([]);
  });

  it("registers each demo under the name of a component the theme styles", () => {
    expect(
      registered.filter((name) => !themed.includes(name)),
      "Export each demo from src/demos/index.ts as the @effect/ui-kit component it shows, such as RadioGroup.",
    ).toEqual([]);
  });

  it("keeps each demo in the file its component's page is named after", () => {
    expect(filesIn(new URL("../src/demos/", import.meta.url))).toEqual(
      [...registered.map(slugOf), "index"].sort(),
    );
  });

  // A page's path is the name of the theme's module, so a link from the theme's README, and the
  // demo's own import, read the same. OTPField is the name whose capitals run together.
  it("gives every component the path its module is named after", () => {
    expect(components.filter(({ name, file }) => slugOf(name) !== file)).toEqual([]);
  });
});
