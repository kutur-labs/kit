// The audit's parts that need no browser: how options merge, the variations as data, and the
// Vitest layer refusing a host that lays out no boxes.

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import * as Audit from "../src/Audit.ts";

describe("merge", () => {
  it("takes root, level and rules from the second where it has them", () => {
    const preset: Audit.Options = { root: "#app", level: "AA", rules: ["Edge"] };

    expect(Audit.merge(preset, {})).toEqual(preset);
    expect(Audit.merge(preset, { root: "#dialog", level: "strict", rules: ["Focus"] })).toEqual({
      root: "#dialog",
      level: "strict",
      rules: ["Focus"],
    });
  });

  it("joins exclude, hairline and disabled with a comma", () => {
    expect(
      Audit.merge(
        { exclude: "#a", hairline: "input", disabled: "[data-disabled]" },
        { exclude: "#b", hairline: "textarea", disabled: "[inert]" },
      ),
    ).toEqual({
      exclude: "#a, #b",
      hairline: "input, textarea",
      disabled: "[data-disabled], [inert]",
    });
    expect(Audit.merge({}, { exclude: "#b" })).toEqual({ exclude: "#b" });
  });

  it("unites settling and states, without repeats", () => {
    expect(
      Audit.merge(
        { settling: ["data-starting-style"], states: ["data-active"] },
        { settling: ["data-starting-style", "data-ending-style"], states: ["data-today"] },
      ),
    ).toEqual({
      settling: ["data-starting-style", "data-ending-style"],
      states: ["data-active", "data-today"],
    });
  });

  it("unites inline.sometimes by selector", () => {
    expect(
      Audit.merge(
        { inline: { sometimes: { "[role=listbox]": ["max-block-size"], "#a": ["top"] } } },
        { inline: { sometimes: { "[role=listbox]": ["overflow-y", "max-block-size"] } } },
      ),
    ).toEqual({
      inline: {
        sometimes: { "[role=listbox]": ["max-block-size", "overflow-y"], "#a": ["top"] },
      },
    });
  });
});

describe("variations", () => {
  it("are the seven, in order, and each is found by its name", () => {
    expect(Audit.variations.map(({ name }) => name)).toEqual([
      "light",
      "dark",
      "reduced-motion",
      "forced-colors-light",
      "forced-colors-dark",
      "narrow",
      "touch",
    ]);

    for (const each of Audit.variations) expect(Audit.variation(each.name)).toEqual(each);
    expect(Audit.variation("touch").context).toEqual({
      colorScheme: "light",
      reducedMotion: "no-preference",
      forcedColors: "none",
      hasTouch: true,
      viewport: { width: 320, height: 640 },
    });
  });
});

describe("layerVitest", () => {
  it.effect("refuses Node, which has no document", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(Audit.run().pipe(Effect.provide(Audit.layerVitest)));

      expect(error.reason).toEqual(
        Audit.AuditErrorReason.cases.UnsupportedHost.make({ found: "no document" }),
      );
    }),
  );
});
