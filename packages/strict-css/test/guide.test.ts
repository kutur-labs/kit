// The README's examples (test/guide), run: the page renders with its style modules run as they
// are, and the stylesheet has what the page's classes name.
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";

import * as Sheet from "../src/Sheet.ts";
import { view } from "./guide/page.ts";
import { rendered } from "./h.ts";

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
    expect(css).toMatch(/@layer so\{\.O\w+\{inset-inline-end:1rem\}\.O\w+\{position:absolute\}\}$/);
    // The token's default is wider from 48rem.
    expect(css).toMatch(/(--x\w+):\.75rem;.*@media \(min-width:48rem\)\{\1:1rem\}/);
  }),
);
