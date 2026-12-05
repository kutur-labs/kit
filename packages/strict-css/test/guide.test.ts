// The README's examples (test/guide), run: the page renders with its style modules run as they
// are, and the stylesheet has what the page's classes name.
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Sheet from "../src/Sheet.ts";
import { dangerRoot, red } from "./guide/danger.css.ts";
import { DangerButton } from "./guide/danger.ts";
import { head, Meter } from "./guide/meter.ts";
import { view } from "./guide/page.ts";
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
    expect(css).toMatch(/(--x\w+):\.75rem;.*@media \(min-width:48rem\)\{\1:1rem\}/);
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
