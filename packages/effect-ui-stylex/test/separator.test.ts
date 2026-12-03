// Separator on the server, with no browser: a hairline with its role, and a vertical one drawn
// apart.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { Html, HtmlServer } from "effect/ui/html";

import { Separator } from "../src/components/separator.ts";
import { rule } from "../src/design/looks.ts";
import { elements, tokens, type Rendered } from "./html.ts";

const s = stylex.create({ accent: { backgroundColor: "red" } });

const Rules = Html.component({
  name: "Rules",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.children(
      Separator(h).attr("data-case", "across"),
      Separator(h, { props: { orientation: "vertical" } }).attr("data-case", "down"),
      Separator(h, { element: h.div.attr("role", "none") }).attr("data-case", "decorative"),
      Separator(h, { style: s.accent }).attr("data-case", "restyled"),
    ),
});

const drawn = Effect.map(HtmlServer.renderToHtml(Rules, {}), ({ html }) => elements(html));

const at = (all: ReadonlyArray<Rendered>, name: string) => {
  const found = all.find(({ attributes }) => attributes.get("data-case") === name);

  if (found === undefined) throw new Error(`No separator for ${name}.`);

  return found;
};

describe("Separator", () => {
  it.effect("draws a horizontal hairline announced as a separator", () =>
    Effect.gen(function* () {
      const across = at(yield* drawn, "across");

      expect(across.attributes.get("role")).toBe("separator");
      expect(across.attributes.get("aria-orientation")).toBe("horizontal");
      expect(across.classes).toEqual(tokens(stylex.attrs(rule.line, rule.horizontal)));
    }),
  );

  it.effect("draws a vertical one by its orientation", () =>
    Effect.gen(function* () {
      const down = at(yield* drawn, "down");

      expect(down.attributes.get("aria-orientation")).toBe("vertical");
      expect(down.classes).toEqual(tokens(stylex.attrs(rule.line, rule.vertical)));
    }),
  );

  it.effect("keeps a decorative line out of the accessibility tree, and its look", () =>
    Effect.gen(function* () {
      const decorative = at(yield* drawn, "decorative");

      expect(decorative.attributes.get("role")).toBe("none");
      expect(decorative.attributes.has("aria-orientation")).toBe(false);
      expect(decorative.classes).toEqual(tokens(stylex.attrs(rule.line, rule.horizontal)));
    }),
  );

  it.effect("applies the caller's style over its own", () =>
    Effect.gen(function* () {
      const restyled = at(yield* drawn, "restyled");

      expect(restyled.classes).toEqual(tokens(stylex.attrs(rule.line, rule.horizontal, s.accent)));
    }),
  );
});
