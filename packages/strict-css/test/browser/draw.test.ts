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
import * as Style from "../../src/effect-ui/Style.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Recipe from "../../src/Recipe.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Surface from "../../src/Surface.ts";
import * as Token from "../../src/Token.ts";
import { size } from "../animated.ts";

const facts = Part.facts({ states: { on: true, busy: true } });

const part = Part.make("part", facts, { deny: ["boxShadow"] });

const { on, busy } = facts.states;

const rowFacts = Part.facts({ states: { open: true } });

const row = Cond.mark("drawTestRow", rowFacts);

const box = Cond.mark("drawTestBox");

const ink = Token.vars("drawTestInk", { fg: "#102030" });

const soft = Token.vars("drawTestSoft", { fg: Css.mix(ink.fg, 100, "#fff") });

// A theme for `<html>`, and a look that reads the token it sets.
const green = Token.theme(ink, { fg: "#00ff00" });

const inked = Look.make({ color: ink.fg });

// A group that is an element's own, and one a theme inherits.
const own = Token.local("drawTestOwn", { fill: "#000010" });

const open = Token.vars("drawTestOpen", { fill: "#000020" });

// Each refuses a caller the fill. The first lists no group, the second the inherited one, and
// the third the local one, for an override.
const kept = Part.make("kept", Part.noFacts, { deny: ["backgroundColor"] });

const themed = Part.make("themed", Part.noFacts, { deny: ["backgroundColor"], tokens: [open] });

const lent = Part.make("lent", Part.noFacts, { deny: ["backgroundColor"], tokens: [own] });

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
  row: Recipe.make(Part.make("row", rowFacts, {}), { base: Look.make({ mark: row }) }),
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
  quoted: Look.make({
    "::before": { content: Css.content([Css.str('a "quoted" }')], { alt: "" }), color: ink.fg },
  }),
  // An element around the others that themes both groups, and reads the local one itself.
  around: Look.merge(
    Token.theme(own, { fill: "#ff0000" }),
    Token.theme(open, { fill: "#00ff00" }),
    Surface.decor({ fill: own.fill }),
  ),
  kept: Recipe.make(kept, {
    base: Surface.decor({ fill: own.fill }),
    variants: { lit: Recipe.flag(Token.theme(own, { fill: "#000011" })) },
  }),
  themed: Recipe.make(themed, { base: Surface.decor({ fill: open.fill }) }),
  // The second half of a list over the first, and a list's marker, drawn by its item. A marker is
  // text, which a decor holds none of: the item is a surface of its own, which has a fill at rest.
  striped: Look.merge(
    Surface.own({
      label: "drawStriped",
      fill: { rest: "#000031", [Cond.even]: "#000032" },
      ink: "#000034",
    }),
    Look.make({ "::marker": { color: "#000033" } }),
  ),
  // A ring says more than the focus, and the focus more than the focus within: written here
  // with the one that says most first.
  focused: Look.merge(
    // It draws an input too, whose placeholder's color the types ask of it.
    Surface.own({
      label: "drawFocused",
      fill: "transparent",
      ink: "#000036",
      placeholder: "#000036",
    }),
    Look.make({
      columnRuleStyle: {
        [Cond.focusVisible]: "solid",
        [Cond.focus]: "dashed",
        [Cond.focusWithin]: "dotted",
        rest: "none",
      },
      borderColor: { rest: "#000034", [Cond.invalid]: "#000035" },
      borderStyle: "solid",
      borderWidth: "1px",
    }),
  ),
  lent: Recipe.make(lent, { base: Surface.decor({ fill: own.fill }) }),
  // What a browser must read as written: a filter, a text's shadow, tracks an item spans, and
  // lines cut by the one property every browser clamps with.
  frosted: Look.merge(
    Surface.decor({
      clip: "padding-box",
      filter: Css.filter({ blur: "2px", brightness: 1.5 }),
    }),
    Look.make({
      backdropFilter: Css.filter({ blur: "4px" }),
      textShadow: Css.textShadow({ x: "1px", y: "2px", blur: "3px", color: "#000040" }),
    }),
  ),
  gallery: Look.make({
    display: "grid",
    gridTemplateColumns: Css.tracks(["50px"], 4),
    gridAutoRows: "20px",
    inlineSize: "200px",
  }),
  spanning: Look.make({ gridColumnEnd: Css.span(3) }),
  clamped: Look.make({
    display: "-webkit-box",
    boxOrient: "block-axis",
    lineClamp: 2,
    overflow: "hidden",
    inlineSize: "40px",
    lineHeight: "10px",
    fontSize: size("10px"),
    overflowWrap: "anywhere",
  }),
  table: Look.make({ borderCollapse: "collapse", tableLayout: "fixed", captionSide: "bottom" }),
};

// A caller's theme of the local group, for the contract that lists it.
const blue = Part.override(lent, Token.theme(own, { fill: "#0000ff" }));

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
      Style.on(h, "div", recipes.nested).attr("data-sample", "nested"),
      Style.on(h, "div", recipes.reversed).attr("data-sample", "reversed"),
      Style.on(h, "div", recipes.nested, { override: flat }).attr("data-sample", "overridden"),
      Style.on(h, "div", recipes.padded).attr("data-sample", "padded"),
      Style.on(h, "div", recipes.wide).attr("data-sample", "wide"),
      Style.on(h, "div", recipes.toned, { props: { tone: undefined } }).attr(
        "data-sample",
        "toned",
      ),
      Style.on(h, "div", recipes.toned, { props: { tone: "red" } }).attr(
        "data-sample",
        "toned-red",
      ),
      Style.on(h, "div", recipes.row)
        .attr("data-sample", "row")
        .children(Style.on(h, "span", recipes.cell).attr("data-sample", "cell").children("cell")),
      Style.on(h, "div", recipes.holder)
        .attr("data-sample", "holder")
        .children(
          Style.on(h, "div", recipes.box)
            .attr("data-sample", "box")
            .children(
              Style.on(h, "span", recipes.boxed).attr("data-sample", "boxed").children("x"),
            ),
        ),
      Style.on(h, "div", recipes.holder).attr("data-sample", "empty-holder"),
      Style.on(h, "div", recipes.quoted).attr("data-sample", "quoted"),
      h.ul.children(
        Style.on(h, "li", recipes.striped).attr("data-sample", "first-item").children("a"),
        Style.on(h, "li", recipes.striped).attr("data-sample", "second-item").children("b"),
      ),
      Style.on(h, "div", recipes.focused)
        .attr("data-sample", "field")
        .children(
          Style.on(h, "input", recipes.focused).attrs({ "data-sample": "input", required: "" }),
        ),
      Style.on(h, "div", recipes.around)
        .attr("data-sample", "around")
        .children(
          Style.on(h, "div", recipes.kept, { props: { lit: undefined } }).attr(
            "data-sample",
            "kept",
          ),
          Style.on(h, "div", recipes.kept, { props: { lit: true } }).attr("data-sample", "lit"),
          Style.on(h, "div", recipes.themed).attr("data-sample", "themed"),
          Style.on(h, "div", recipes.lent).attr("data-sample", "lent"),
          Style.on(h, "div", recipes.lent, { override: blue }).attr("data-sample", "lent-blue"),
        ),
      Style.on(h, "div", recipes.frosted).attr("data-sample", "frosted").children("frosted"),
      Style.on(h, "div", recipes.gallery)
        .attr("data-sample", "gallery")
        .children(Style.on(h, "div", recipes.spanning).attr("data-sample", "spanning")),
      Style.on(h, "p", recipes.clamped)
        .attr("data-sample", "clamped")
        .children("one two three four five six seven eight nine ten eleven twelve"),
      Style.on(h, "table", recipes.table).attr("data-sample", "table"),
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

// `vite dev` gives each style module a `<style>` of its own with the defaults it reads, so a
// module loaded after the theme's states the default again, later in the page.
it.live("sets a token with a theme drawn on <html>, whatever states its default after", () =>
  Effect.gen(function* () {
    const html = document.documentElement;
    const before = html.className;
    const again = document.head.appendChild(document.createElement("style"));

    yield* Effect.addFinalizer(() =>
      Effect.sync(() => {
        html.className = before;
        again.remove();
      }),
    );

    again.textContent = Sheet.css(inked);
    html.className = Style.bodyClass(green).tokens.join(" ");

    const probe = document.body.appendChild(document.createElement("span"));

    yield* Effect.addFinalizer(() => Effect.sync(() => probe.remove()));
    probe.className = Style.bodyClass(inked).tokens.join(" ");

    expect(again.textContent).toContain("#102030");
    expect(getComputedStyle(probe).color).toBe("rgb(0, 255, 0)");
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

    expect(before.content).toBe(String.raw`"a \"quoted\" }" / ""`);
    expect(before.color).toBe("rgb(16, 32, 48)");
  }),
);

// A theme is an assignment a custom property inherits. A local token's property is registered
// as one that does not, so what an element around sets stops at that element.
it.live("keeps a local token from a theme of an element around, and takes an inherited one", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const fill = (name: string) => getComputedStyle(sample(name)).backgroundColor;

    // The element that themes the local group draws it: the theme is set, and stays there.
    expect(fill("around")).toBe("rgb(255, 0, 0)");
    expect(fill("kept")).toBe("rgb(0, 0, 16)");
    expect(fill("lent")).toBe("rgb(0, 0, 16)");
    // The group the contract lists is reached, as a caller's override would reach it.
    expect(fill("themed")).toBe("rgb(0, 255, 0)");
  }),
);

it.live(
  "sets a local token on its own element: by a variant, and by an override of a listed group",
  () =>
    Effect.gen(function* () {
      const sample = yield* samples;

      expect(getComputedStyle(sample("lit")).backgroundColor).toBe("rgb(0, 0, 17)");
      expect(getComputedStyle(sample("lent-blue")).backgroundColor).toBe("rgb(0, 0, 255)");
    }),
);

it.live("draws the even items of a list apart, and a list's marker", () =>
  Effect.gen(function* () {
    const sample = yield* samples;

    expect(getComputedStyle(sample("first-item")).backgroundColor).toBe("rgb(0, 0, 49)");
    expect(getComputedStyle(sample("second-item")).backgroundColor).toBe("rgb(0, 0, 50)");
    expect(getComputedStyle(sample("first-item"), "::marker").color).toBe("rgb(0, 0, 51)");
  }),
);

// A text field that has the focus always shows its ring, in every browser.
it.live("draws the focus condition that says most, and a field its constraints refuse", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const input = sample("input");

    expect(getComputedStyle(input).columnRuleStyle).toBe("none");
    // Required and empty.
    expect(getComputedStyle(input).borderBlockStartColor).toBe("rgb(0, 0, 53)");
    expect(getComputedStyle(sample("field")).borderBlockStartColor).toBe("rgb(0, 0, 52)");

    input.focus();

    expect(getComputedStyle(input).columnRuleStyle).toBe("solid");
    // The element around it has the focus within, and not the focus.
    expect(getComputedStyle(sample("field")).columnRuleStyle).toBe("dotted");

    input.blur();
  }),
);

it.live("draws a filter, a text's shadow and a clipped fill as they were written", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const style = getComputedStyle(sample("frosted"));

    expect(style.filter).toBe("blur(2px) brightness(1.5)");
    // WebKit before 18 computes the prefixed property alone: the rule declares both.
    expect(
      style.getPropertyValue("backdrop-filter") ||
        style.getPropertyValue("-webkit-backdrop-filter"),
    ).toBe("blur(4px)");
    expect(style.textShadow).toBe("rgb(0, 0, 64) 1px 2px 3px");
    expect(
      style.getPropertyValue("background-clip") ||
        style.getPropertyValue("-webkit-background-clip"),
    ).toBe("padding-box");
  }),
);

it.live("spans the tracks of a grid, cuts a text after its lines, and lays a table out", () =>
  Effect.gen(function* () {
    const sample = yield* samples;

    // Three tracks of fifty pixels.
    expect(sample("spanning").getBoundingClientRect().width).toBe(150);
    expect(getComputedStyle(sample("spanning")).gridColumnEnd).toBe("span 3");
    // Two lines of ten pixels, of a text that fills more.
    expect(sample("clamped").getBoundingClientRect().height).toBe(20);
    expect(sample("clamped").scrollHeight).toBeGreaterThan(20);
    expect(getComputedStyle(sample("table")).borderCollapse).toBe("collapse");
    expect(getComputedStyle(sample("table")).tableLayout).toBe("fixed");
    expect(getComputedStyle(sample("table")).captionSide).toBe("bottom");
  }),
);
