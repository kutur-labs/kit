// The token groups are named with the package's prefix. A group's name is the page's, shared by
// every style module of a build: an app that makes a group of the same word as a group here has
// a group of its own, and one of the same name is refused as two contents of one name.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";
import { expect, it } from "vitest";

import "../src/components/range-calendar.css.ts";
import { ground, palette } from "../src/design/tokens.css.ts";

const said = (make: () => object): string => {
  try {
    make();

    return "nothing";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

it("leaves an app its own group of the words palette, tone and box", () => {
  expect(palette.bg).toBeDefined();
  expect(said(() => Token.vars("palette", { bg: "#000001" }))).toBe("nothing");
  expect(said(() => Token.vars("tone", { base: "#000001" }))).toBe("nothing");
  expect(said(() => Token.vars("box", { height: "1rem" }))).toBe("nothing");
});

it("refuses a group of the package's own name with other contents", () => {
  expect(said(() => Token.vars("effectUiPalette", { bg: "#000001" }))).toContain(
    "Two contents are named the token effectUiPalette.bg",
  );
});

const sources = readdirSync(path.join(import.meta.dirname, "../src"), {
  recursive: true,
  encoding: "utf8",
})
  .filter((file) => file.endsWith(".ts"))
  .map((file) => readFileSync(path.join(import.meta.dirname, "../src", file), "utf8"));

const named = (pattern: RegExp): ReadonlyArray<string> =>
  sources.flatMap((source) => [...source.matchAll(pattern)].map((match) => match[1] ?? ""));

// Every group a module of the package makes, read from the sources: a group added later is read
// as these are.
const groups = named(/(?:Token\.(?:vars|consts|local)|Surface\.ground)\(\s*"([^"]*)"/g);

it("names every group it makes with the prefix effectUi", () => {
  expect(groups).toEqual(
    expect.arrayContaining([
      "effectUiPalette",
      "effectUiCorners",
      "effectUiScale",
      "effectUiType",
      "effectUiTone",
      "effectUiBox",
      "effectUiDevice",
      "effectUiLayers",
      "effectUiGround",
    ]),
  );
  expect(groups.filter((name) => !/^effectUi[A-Z]/.test(name))).toEqual([]);
});

// range-calendar.css.ts makes the library's band. A surface's id is the build's hash of its
// definition, so an app's own `band` of other colors is another surface: no prefix is needed.
it("leaves an app its own surface of the word band", () => {
  expect(said(() => Surface.make(ground, { label: "band", fill: "#000001", ink: "#ffffff" }))).toBe(
    "nothing",
  );
});
