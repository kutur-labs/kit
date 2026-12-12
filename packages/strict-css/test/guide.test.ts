// The README's examples (test/guide), run: the page renders with its style modules run as they
// are, and the stylesheet has what the page's classes name.
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Style from "../src/effect-ui/Style.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Sheet from "../src/Sheet.ts";
import { dangerRoot, red } from "./guide/danger.css.ts";
import { DangerButton } from "./guide/danger.ts";
import { caption, dialog, fade, gallery, raised, tile } from "./guide/gallery.css.ts";
import lint from "./guide/lint.ts";
import { head, Meter } from "./guide/meter.ts";
import { view } from "./guide/page.ts";
import { page as staticPage, reported, StyleErrors } from "./guide/static.ts";
import { tab } from "./guide/tabs.css.ts";
import { Tabs } from "./guide/tabs.ts";
import vitestConfig from "./guide/vitest.config.ts";
import { rendered } from "./h.ts";
import { classOf } from "./untyped.ts";

it.effect("renders the guide's page with a rule for every class it draws", () =>
  Effect.gen(function* () {
    const page = yield* rendered(view);
    // The stylesheet of everything the style modules made, as a server with no plugin sends it.
    const css = Sheet.css();

    const drawn = [...page.html.matchAll(/class="([^"]*)"/g)].flatMap(([, names = ""]) =>
      names.split(" "),
    );

    const ruled = new Set(Sheet.classes().map((atom) => atom.className));

    expect(page.failures).toEqual([]);
    expect(page.html).toMatch(/<button[^>]*type="button"[^>]*>Save<\/button>/);
    expect(drawn.filter((name) => !ruled.has(name))).toEqual([]);
    // The caller's override is in the layer above the recipe's, with the two declarations of it.
    const [, overrides = ""] = /@layer so\{(.*)$/.exec(css) ?? [];

    expect(overrides).toMatch(/\.O\w+\{inset-inline-end:1rem\}/);
    expect(overrides).toMatch(/\.O\w+\{position:absolute\}/);
    expect(css.indexOf("@layer so{")).toBeGreaterThan(css.indexOf("@layer sc{"));
    // The token's default is wider from 48rem.
    expect(css).toMatch(/(--x\w+):\.75rem;.*@media \(width>=48rem\)\{\1:1rem\}/);
  }),
);

it.effect("draws the meter with its number inline, placed in the element `wrap` gives", () =>
  Effect.gen(function* () {
    const page = yield* rendered((h) => h.section.children(Meter(h, 0.4), Meter(h, 1)));
    const css = Sheet.css();

    expect(page.failures).toEqual([]);
    // The drawn element is inside the wrapper, with the share as a custom property.
    expect(page.html).toMatch(
      /<div role="presentation"><div class="[^"]+" style="(--y\w+):40%"><\/div><\/div>/,
    );
    expect(page.html).toMatch(/style="--y\w+:100%"/);
    // The fill is the meter's own: its property is registered as one that does not inherit,
    // and its default is read where the token is.
    const [, fill = "none"] = /background-color:var\((--x\w+),#0068d6\)/.exec(css) ?? [];

    expect(css).toContain(`@property ${fill}{syntax:"*";inherits:false}`);
    // The mark's state is read by the look inside the row.
    expect(css).toMatch(/\.op\w+:where\(\.M\w+:hover \*\)\{opacity:1\}/);
    expect(head.map((entry) => entry._tag)).toEqual(["HtmlClass"]);
  }),
);

it.effect("draws the wrapper's override and its caller's on the button it wraps", () =>
  Effect.gen(function* () {
    const squared = Part.override(dangerRoot, Look.make({ borderRadius: 0 }));

    const page = yield* rendered((h) =>
      DangerButton(h, { variant: "ghost", style: squared }).children("Delete"),
    );

    const [, classes = ""] = /<button[^>]*class="([^"]*)"/.exec(page.html) ?? [];

    expect(page.failures).toEqual([]);
    expect(classes).toContain(`${classOf(red)} ${classOf(squared)}`);
  }),
);

it.effect("draws the tabs with the states their part writes, on a server with no plugin", () =>
  Effect.gen(function* () {
    const html = yield* staticPage;
    const [, css = ""] = /<style>(.*)<\/style>/.exec(html) ?? [];
    const [first = "", second = ""] = html.match(/<button[^>]*>/g) ?? [];

    // A state that is on is the attribute with no value, one that is off is no attribute, and a
    // state with values is written with its value.
    expect(first).toMatch(/aria-selected="true" data-selected data-edge="start"/);
    expect(second).toMatch(/aria-selected="false" data-edge="end"/);
    expect(second).not.toContain("data-selected");
    // The stylesheet is the one of what the page's style modules made, read after the render.
    expect(css).toBe(Sheet.css());
    // Each condition of the tabs' looks is a rule that reads what the part wrote.
    expect(css).toMatch(/\.co\w+:where\(\[data-selected\]\)\{color:/);
    expect(css).toMatch(/:where\(\[aria-selected="true"\]\)\{font-weight:600\}/);
    expect(css).toMatch(/:where\(\[data-edge="start"\]\)\{border-start-start-radius:\.5rem\}/);
    expect(css).toMatch(/@container \w+ \(inline-size>=30rem\)/);
    expect(css).toMatch(/@supports \(text-wrap-style:balance\)/);
    expect(css).toMatch(/:where\(:has\(\.M\w+\[data-selected\]\)\)\{border-block-end-color:/);
    expect(css).toMatch(
      /:where\(\.M\w+\[data-selected\]~\*,:has\(~\.M\w+\[data-selected\]\)\)\{opacity:1\}/,
    );
    // The custom property the part writes, read by the indicator's look.
    expect(css).toMatch(/inline-size:var\(--active-width\)/);
  }),
);

it.effect("draws a compound's look for the case of the variant it is keyed by", () =>
  Effect.gen(function* () {
    const draw = (variant: "line" | "pill" | undefined, active: string | undefined) =>
      rendered((h) => Tabs(h, { names: ["One"], selected: "One", variant, active }));

    const classesOf = (html: string) => /<button[^>]*class="([^"]*)"/.exec(html)?.[1] ?? "";
    const underline = /\.(tdl\w+)\{text-decoration-line:underline\}/.exec(Sheet.css(tab))?.[1];
    const filled = /\.(bg\w+)\{background-color:/.exec(Sheet.css(tab))?.[1];

    const [rest, line, pill] = yield* Effect.all([
      draw(undefined, undefined),
      draw(undefined, "One"),
      draw("pill", "One"),
    ]);

    expect(underline).toBeDefined();
    expect(filled).toBeDefined();
    expect(classesOf(rest.html).split(" ")).not.toContain(underline);
    // The variant left out is its default, `line`.
    expect(classesOf(line.html).split(" ")).toContain(underline);
    expect(classesOf(pill.html).split(" ")).toContain(filled);
    expect(classesOf(pill.html).split(" ")).not.toContain(underline);
  }),
);

it.effect("gives a view's StyleError to the handler of Render.layer", () =>
  Effect.gen(function* () {
    // SAFETY: a class string in place of a look is what JavaScript gives, and what the types
    // refuse: the view throws where it draws.
    const broken = rendered((h) => Style.on(h, "div", "card" as never));

    yield* broken.pipe(Effect.provide(StyleErrors));

    expect(reported).toEqual(['/Page: Uncompiled {"given":"card"}']);
  }),
);

it("makes the values of the gallery's looks with their constructors, and its pipes", () => {
  const css = Sheet.css(gallery, tile, caption, fade, dialog, raised);

  expect(css).toContain("grid-template-columns:repeat(auto-fill,minmax(12rem,1fr))");
  expect(css).toContain("filter:brightness(1.1) saturate(1.2)");
  expect(css).toContain("grid-column-end:span 2");
  // The caption is three looks merged: the clamp of one, the shadows of another, a scrim.
  expect(css).toContain("-webkit-line-clamp:2");
  expect(css).toContain("background-color:rgb(0 0 0/.6)");
  expect(css).toContain("text-shadow:0 1px 0 #000,0 1px 2px rgb(0 0 0/.4)");
  expect(css).toContain("background-image:linear-gradient(to bottom,transparent,rgb(0 0 0/.6))");
  expect(css).toContain("backdrop-filter:blur(8px)");
  // The piped override is one a view passes as `override`.
  expect(Part.isOverride(raised)).toBe(true);
  expect(css).toMatch(/@layer so\{\.O\w+\{z-index:1\}\}/);
});

it("configures the plugin for Vitest and the two lint rules for Oxlint", () => {
  expect(vitestConfig).toMatchObject({ plugins: [{ name: "strict-css" }] });
  expect(JSON.stringify(lint)).toContain("kit/strict-css-no-spread");
  expect(JSON.stringify(lint)).toContain("kit/strict-css-condition-key");
});
