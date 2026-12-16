// A focusable element draws its focus ring as an outline that `Focus` writes under
// `:focus-visible`, in the focus color, and the edge that holds it at rest under forced colors.
// No look writes an outline, so a caller's override cannot replace the ring. The shadow holds the
// element's edge, and a caller's override replaces a key in every state: so the contract of every
// recipe that draws the ring refuses `boxShadow` to a caller. test/types/guarantees.ts holds a few
// of them by name; this asks every recipe the components export, so a new one cannot leave it
// out.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Sheet from "@kutur-kit/strict-css/Sheet";
import { describe, expect, it } from "vitest";

import { thumb } from "../src/components/slider.css.ts";
import { focus, themes } from "../src/design/looks.css.ts";

// What a style module of the components exports: a recipe, a look, a contract, an override, or
// a record of looks.
type Exported =
  | Recipe.Any
  | Look.Any
  | Part.Any
  | Part.Override<string, string, string>
  | Readonly<Record<string, Look.Any>>;

// Every style module of the components, and what each exports.
const modules = import.meta.glob<Readonly<Record<string, Exported>>>("../src/components/*.css.ts", {
  eager: true,
});

const recipes = Object.entries(modules).flatMap(([file, exported]) =>
  Object.entries(exported).flatMap(([name, value]) =>
    Recipe.isRecipe(value)
      ? [{ name: `${file.slice(file.lastIndexOf("/") + 1)}: ${name}`, recipe: value }]
      : [],
  ),
);

// The ring's color, read off the look that draws it.
const [ringColor = "none"] = /outline-color:[^;}]+/.exec(Sheet.css(focus.ring)) ?? [];

const shadowed = Look.make({ boxShadow: "none" });

// `Part.override` and `Recipe.part` as JavaScript calls them: the types refuse the override
// this asks about, and say nothing of a recipe whose own type is not known.
// SAFETY: the call is of what the runtime refuses, which no typed call reaches.
const override: (contract: Part.Any, look: Look.Any) => Part.Override<string, string, string> =
  Part.override as never;

// SAFETY: a recipe made here holds its contract, which `isRecipe` has found it to be.
const contractOf: (recipe: Recipe.Any) => Part.Any = Recipe.part as never;

// Whether a contract leaves a caller the shadow: the override is made, or refused.
const takesShadow = (contract: Part.Any) => {
  try {
    override(contract, shadowed);

    return true;
  } catch {
    return false;
  }
};

describe("a focus ring", () => {
  const ringed = recipes.filter(({ recipe }) => Sheet.css(recipe).includes(ringColor));

  it("draws the thumb ring and halo over both the track and the selected range", () => {
    const css = Sheet.css(thumb);

    expect(css).toContain(":where(:has(:focus-visible)){outline-color:#000}");
    expect(css).toContain(":where(:has(:focus-visible)){box-shadow:0 0 0 2px #fff,");
    expect(takesShadow(contractOf(thumb))).toBe(false);
  });

  it("is an outline in the focus color, drawn under :focus-visible", () => {
    expect(ringColor).toMatch(/^outline-color:var\(--\w+/);
    expect(Sheet.css(focus.ring)).toMatch(/:focus-visible\)\{outline-color:var\(--\w+/);
  });

  it("is no caller's to replace: a look that writes an outline is refused", () => {
    // SAFETY: the call is of what the types refuse, which the run refuses too.
    const make = Look.make as (fields: Readonly<Record<string, string>>) => Look.Any;

    expect(() => make({ outlineStyle: "none" })).toThrow(/is written by Focus\.ring/);
  });

  it("is drawn by the recipes of the controls", () => {
    expect(ringed.map(({ name }) => name)).toEqual(
      expect.arrayContaining([
        "button.css.ts: button",
        "select.css.ts: trigger",
        "select.css.ts: item",
        "menu.css.ts: item",
        "combobox.css.ts: inputGroup",
        "tabs.css.ts: tab",
        "input.css.ts: input",
      ]),
    );
  });

  it("leaves no caller the shadow of a recipe that draws it, which holds the edge", () => {
    expect(
      ringed.flatMap(({ name, recipe }) => (takesShadow(contractOf(recipe)) ? [name] : [])),
    ).toEqual([]);
  });

  it("is reported open on a contract that leaves a caller the shadow", () => {
    expect(takesShadow(Part.make("test/Free", Part.noFacts, { tokens: themes }))).toBe(true);
  });
});
