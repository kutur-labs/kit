// The Inline rule: a class declaration the element's style attribute shadows, on elements a
// look draws, as a renderer leaves a part it places.

import type * as Look from "../../../src/Look.ts";

import { layer } from "@effect/vitest";
import { Effect } from "effect";
import { expect, onTestFinished } from "vitest";

import * as Audit from "../../../src/Audit.ts";
import { classOf } from "../../untyped.ts";
import { hovered, placed } from "./inline.css.ts";

const drawn = (looks: ReadonlyArray<Look.Free>, style: string, dir: "ltr" | "rtl" = "ltr") => {
  const element = document.body.appendChild(document.createElement("div"));

  element.id = "probe";
  element.dir = dir;
  element.textContent = "Probe";
  element.className = looks.map(classOf).join(" ");
  element.setAttribute("style", style);
  onTestFinished(() => {
    element.remove();
  });

  return element;
};

const found = (options: Audit.Options = {}) =>
  Audit.run({ root: "#probe", rules: ["Inline"], ...options }).pipe(
    Effect.map((findings) => findings.filter(Audit.is(["Inline"])).map(({ property }) => property)),
  );

layer(Audit.layerVitest, { buildPerTest: true })("Inline", (it) => {
  it.effect("reports a class property the style attribute declares, by either of its names", () =>
    Effect.gen(function* () {
      // `left` is the inline start of a left-to-right element, and `max-height` the block size
      // of a horizontal one: a look names both logically, and a renderer writes them physically.
      drawn([placed], "left: 0px; max-height: 100%; --available-height: 100vh");

      expect(new Set(yield* found())).toEqual(new Set(["inset-inline-start", "max-block-size"]));
    }),
  );

  it.effect("carries the property, the class rule and the declaration it lost to", () =>
    Effect.gen(function* () {
      drawn([placed], "left: 0px");
      const [finding] = yield* Audit.run({ root: "#probe", rules: ["Inline"] });

      // The look's class that declares the property: its rule names that class alone.
      const rule =
        finding !== undefined && Audit.Finding.guards.Inline(finding) ? finding.rule : "";

      expect(
        classOf(placed)
          .split(" ")
          .map((name) => `.${name}`),
      ).toContain(rule);
      expect(finding).toEqual(
        new Audit.Inline({
          at: 'div#probe "Probe"',
          pseudo: null,
          wcag: [],
          property: "inset-inline-start",
          rule,
          declared: "left",
          reason: Audit.InlineReason.cases.Shadowed.make({}),
          message: `div#probe "Probe" takes inset-inline-start from a class (${rule}), and its style attribute declares left, which beats every class, so the class never applies. Take the property out of the element's look and exclude it from its style option, or list it in inline.sometimes when the attribute declares it in some states only.`,
        }),
      );
    }),
  );

  it.effect("reads a logical property in the element's direction", () =>
    Effect.gen(function* () {
      const element = drawn([placed], "left: 0px", "rtl");

      expect(yield* found()).toEqual([]);

      element.setAttribute("style", "right: 0px");
      expect(yield* found()).toEqual(["inset-inline-start"]);
    }),
  );

  it.effect("counts a rule under a pointer state, and leaves out what `sometimes` names", () =>
    Effect.gen(function* () {
      drawn([placed, hovered], "inset: auto; max-height: 100%");

      expect(new Set(yield* found())).toEqual(
        new Set(["inset-inline-start", "max-block-size", "inset-block-start"]),
      );
      expect(
        yield* found({
          inline: { sometimes: { "#probe": ["max-block-size", "inset-block-start"] } },
        }),
      ).toEqual(["inset-inline-start"]);
    }),
  );

  it.effect("reports nothing for a class and a style that set different properties", () =>
    Effect.gen(function* () {
      drawn([placed], "position: fixed; margin-left: 0px; --anchor-width: 10px");

      expect(yield* found()).toEqual([]);
    }),
  );
});
