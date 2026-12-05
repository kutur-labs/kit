// Runs in Chromium, Firefox and WebKit: what the stylesheet draws, as the browser computes it.
// The text of the rules is the Node tests'; these are the claims only a browser can hold: that
// the branch that says more wins whatever order it was written in, that a caller's override
// replaces a key in every branch, that a wider width wins, and that marks and containers select
// what they say.

import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { BrowserHost, Html } from "effect/ui/html";
import { expect } from "vitest";
import { page } from "vitest/browser";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Style from "../../src/Style.ts";
import * as Token from "../../src/Token.ts";

const facts = Part.facts({ states: { on: true, busy: true } });

const part = Part.make(facts, { deny: ["boxShadow"] });

const { on, busy } = facts.states;

const rowFacts = Part.facts({ states: { open: true } });

const row = Cond.mark("drawTestRow", rowFacts);

const box = Cond.mark("drawTestBox");

const ink = Token.vars("drawTestInk", { fg: "#102030" });

const soft = Token.vars("drawTestSoft", { fg: Css.mix(ink.fg, 100, "#fff") });

const sm = Cond.minWidth("40rem");

const md = Cond.minWidth("48rem");

const recipes = {
  // The same field in two key orders: the branch for both is drawn where both hold.
  nested: Recipe.make(part, {
    base: Look.make({
      color: { rest: "#000001", [on]: { rest: "#000002", [busy]: "#000003" }, [busy]: "#000004" },
    }),
  }),
  reversed: Recipe.make(part, {
    base: Look.make({
      color: { [busy]: "#000004", [on]: { [busy]: "#000003", rest: "#000002" }, rest: "#000001" },
    }),
  }),
  padded: Recipe.make(part, {
    base: Look.replace(
      Look.make({ paddingInline: "32px" }),
      Look.make({ paddingInlineStart: "16px" }),
    ),
  }),
  wide: Recipe.make(part, {
    base: Look.make({ rowGap: { [md]: "3px", rest: "1px", [sm]: "2px" }, display: "grid" }),
  }),
  toned: Recipe.make(part, {
    base: Look.make({ color: soft.fg }),
    variants: { tone: Recipe.optional({ red: Token.theme(ink, { fg: "#ff0000" }) }) },
  }),
  row: Recipe.make(Part.make(rowFacts, {}), { base: Look.make({ mark: row }) }),
  cell: Look.make({
    opacity: { rest: 0.5, [Cond.within(row, rowFacts.states.open)]: 1 },
  }),
  box: Look.make({ mark: box, containerType: "inline-size", inlineSize: "400px" }),
  boxed: Look.make({
    opacity: {
      rest: 0.25,
      [Cond.minInlineSize(box, "300px")]: 0.75,
      [Cond.minInlineSize(box, "500px")]: 1,
    },
  }),
  holder: Look.make({ opacity: { rest: 0.5, [Cond.has(box)]: 1 } }),
  quoted: Look.make({ "::before": { content: Css.str('a "quoted" }'), color: ink.fg } }),
};

// A caller's override of a key the recipe sets with branches, with one value.
const flat = Part.override(part, Look.make({ color: "#0000aa" }));

const Samples = Html.component({
  name: "Samples",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.children(
      h.div.pipe(Style.on(recipes.nested)).attr("data-sample", "nested"),
      h.div.pipe(Style.on(recipes.reversed)).attr("data-sample", "reversed"),
      h.div.pipe(Style.on(recipes.nested, { override: flat })).attr("data-sample", "overridden"),
      h.div.pipe(Style.on(recipes.padded)).attr("data-sample", "padded"),
      h.div.pipe(Style.on(recipes.wide)).attr("data-sample", "wide"),
      h.div
        .pipe(Style.on(recipes.toned, { props: { tone: undefined } }))
        .attr("data-sample", "toned"),
      h.div
        .pipe(Style.on(recipes.toned, { props: { tone: "red" } }))
        .attr("data-sample", "toned-red"),
      h.div
        .pipe(Style.on(recipes.row))
        .attr("data-sample", "row")
        .children(h.span.pipe(Style.on(recipes.cell)).attr("data-sample", "cell").children("cell")),
      h.div
        .pipe(Style.on(recipes.holder))
        .attr("data-sample", "holder")
        .children(
          h.div
            .pipe(Style.on(recipes.box))
            .attr("data-sample", "box")
            .children(
              h.span.pipe(Style.on(recipes.boxed)).attr("data-sample", "boxed").children("x"),
            ),
        ),
      h.div.pipe(Style.on(recipes.holder)).attr("data-sample", "empty-holder"),
      h.div.pipe(Style.on(recipes.quoted)).attr("data-sample", "quoted"),
    ),
});

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

// The page's elements by the name each fixture gives them.
const samples = Effect.gen(function* () {
  const root = yield* container;

  yield* BrowserHost.mountEffect(Samples, {}, root);

  return (name: string) => {
    const found = root.querySelector<HTMLElement>(`[data-sample="${name}"]`);

    if (found === null) throw new Error(`The page draws no ${name} sample.`);

    return found;
  };
});

it.live("keeps one <style> in the document that holds the stylesheet of what was made", () =>
  Effect.gen(function* () {
    yield* samples;

    const styles = document.querySelectorAll("style[data-strict-css]");

    expect(styles).toHaveLength(1);
    expect(styles[0]?.textContent).toBe(Sheet.css());
  }),
);

it.live("draws the branch that says more, in either order the field was written in", () =>
  Effect.gen(function* () {
    const sample = yield* samples;

    for (const name of ["nested", "reversed"]) {
      const element = sample(name);
      const color = () => getComputedStyle(element).color;

      expect(color()).toBe("rgb(0, 0, 1)");

      element.setAttribute("data-on", "");
      expect(color()).toBe("rgb(0, 0, 2)");

      element.setAttribute("data-busy", "");
      expect(color()).toBe("rgb(0, 0, 3)");

      element.removeAttribute("data-on");
      expect(color()).toBe("rgb(0, 0, 4)");
    }
  }),
);

it.live("draws a caller's override in place of the recipe's key, in every branch of it", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const element = sample("overridden");

    expect(getComputedStyle(element).color).toBe("rgb(0, 0, 170)");

    element.setAttribute("data-on", "");
    element.setAttribute("data-busy", "");

    expect(getComputedStyle(element).color).toBe("rgb(0, 0, 170)");
  }),
);

it.live("keeps a group's other longhand where one of them is replaced", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const padded = getComputedStyle(sample("padded"));

    expect([padded.paddingInlineStart, padded.paddingInlineEnd]).toEqual(["16px", "32px"]);
  }),
);

it.live("draws the widest width that holds, whatever order the widths were keyed in", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const gap = () => getComputedStyle(sample("wide")).rowGap;

    yield* Effect.promise(() => page.viewport(500, 600));
    expect(gap()).toBe("1px");

    yield* Effect.promise(() => page.viewport(700, 600));
    expect(gap()).toBe("2px");

    yield* Effect.promise(() => page.viewport(900, 600));
    expect(gap()).toBe("3px");
  }),
);

it.live("reaches, with a theme, a default that reads the themed token", () =>
  Effect.gen(function* () {
    const sample = yield* samples;

    expect(getComputedStyle(sample("toned")).color).not.toBe(
      getComputedStyle(sample("toned-red")).color,
    );
    expect(getComputedStyle(sample("toned-red")).color).toMatch(
      /^(?:rgb\(255, 0, 0\)|oklab\(0\.62\d+ 0\.22\d+ 0\.12\d+\))$/,
    );
  }),
);

it.live("draws a branch within a mark while the marked element is in the state it names", () =>
  Effect.gen(function* () {
    const sample = yield* samples;

    expect(getComputedStyle(sample("cell")).opacity).toBe("0.5");

    sample("row").setAttribute("data-open", "");

    expect(getComputedStyle(sample("cell")).opacity).toBe("1");
  }),
);

it.live("asks a marked container its inline size, and draws the widest branch that holds", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const opacity = () => getComputedStyle(sample("boxed")).opacity;

    expect(opacity()).toBe("0.75");

    sample("box").style.inlineSize = "600px";
    expect(opacity()).toBe("1");

    sample("box").style.inlineSize = "200px";
    expect(opacity()).toBe("0.25");
  }),
);

it.live("draws a branch for an element that has the marked one inside", () =>
  Effect.gen(function* () {
    const sample = yield* samples;

    expect(getComputedStyle(sample("holder")).opacity).toBe("1");
    expect(getComputedStyle(sample("empty-holder")).opacity).toBe("0.5");
  }),
);

it.live("writes a string a browser reads back whole, quotes and brace included", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const before = getComputedStyle(sample("quoted"), "::before");

    expect(before.content).toBe(String.raw`"a \"quoted\" }"`);
    expect(before.color).toBe("rgb(16, 32, 48)");
  }),
);
