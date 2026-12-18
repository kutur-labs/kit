// The audit's parts that need no browser: how options merge, the variations as data, the
// manifest a build writes of its statements, and the Vitest layer refusing a host that lays out
// no boxes.

import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";

import * as Audit from "../src/Audit.ts";
import * as Cond from "../src/Cond.ts";
import * as Contrast from "../src/Contrast.ts";
import { manifestOf } from "../src/internal/audit-manifest.ts";
import { sessionScore } from "../src/internal/audit/layout.ts";
import { drawablesOf } from "../src/internal/contrast.ts";
import { hashed } from "../src/internal/emit.ts";
import { store } from "../src/internal/registry.ts";
import { definitionsOf, putSurface } from "../src/internal/statement.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Surface from "../src/Surface.ts";
import { classOf, exported, tablesOf } from "./untyped.ts";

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

// No page takes a screenshot here: the host is refused before it would ask for one.
const noScreenshots: Audit.VitestPage = {
  screenshot: () => Promise.reject(new Error("no browser to take a screenshot in")),
};

describe("layerVitest", () => {
  it.effect("refuses Node, which has no document", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Audit.run().pipe(
          Effect.provide(
            Layer.mergeAll(
              Audit.layerVitest(noScreenshots),
              Audit.layerStatementsNone({ because: "no page" }),
            ),
          ),
        ),
      );

      expect(error.reason).toEqual(
        Audit.AuditErrorReason.cases.UnsupportedHost.make({ found: "no document" }),
      );
    }),
  );
});

describe("the manifest of a build's statements", () => {
  // Made in this realm, as the build makes them: what the manifest names is what a page holds.
  const dimmed = Look.make({
    color: "#171717",
    contrast: { rest: Contrast.text, [Cond.disabled]: Contrast.inactive },
  });

  const track = Surface.decor({ fill: "#d4d4d4" });
  const part = Part.make("part", Part.noFacts, { allow: [] });

  const chip = Recipe.make(part, {
    base: Look.make({ color: "#171717" }),
    variants: {
      quiet: Recipe.flag(Look.make({ opacity: 0.5 })),
      shown: {
        mark: Look.make({ contrast: Contrast.mark }),
        text: Look.make({ contrast: Contrast.text }),
      },
    },
  });

  const made = () =>
    manifestOf({
      // As a style module's exports are read: values the types hold opaque.
      drawables: drawablesOf("app/chip.css.ts", exported({ dimmed, track, chip }), new WeakSet()),
      store: store(),
      definitions: definitionsOf(store()),
      rename: (classes) => classes,
      naming: hashed,
      moduleName: (id) => id,
      report: [],
      stylesheet: null,
    });

  it("names a look by its classes, with each statement and a probe of its branches", () => {
    const [drawing] = made().drawings.filter(({ name }) => name === "app/chip.css.ts dimmed");

    expect(drawing?.base).toEqual(classOf(dimmed).split(" "));
    expect(drawing?.rows).toEqual([
      {
        chosen: {},
        surface: null,
        inks: true,
        on: null,
        readOver: [],
        statements: [
          {
            kind: "contrast",
            branches: ["text", "inactive"],
            probe: "@layer sc{.kkprobe{--kkprobe:0}.kkprobe:where(:disabled){--kkprobe:1}}",
          },
        ],
      },
    ]);
  });

  it("names two surfaces of one label by their ids, and each by its label and module", () => {
    const white = Surface.own({ label: "auditBadge", fill: "#ffffff", ink: "#171717" });
    const grey = Surface.own({ label: "auditBadge", fill: "#eeeeee", ink: "#171717" });
    const onWhite = Look.make({ color: "#404040", on: [white] });
    const onGrey = Look.make({ color: "#404040", on: [grey] });

    const manifest = manifestOf({
      drawables: drawablesOf("app/badge.css.ts", exported({ onWhite, onGrey }), new WeakSet()),
      store: store(),
      definitions: definitionsOf(store()),
      rename: (classes) => classes,
      naming: hashed,
      moduleName: (id) => id.slice(id.lastIndexOf("/") + 1),
      report: [],
      stylesheet: null,
    });

    const badges = manifest.surfaces.filter(({ label }) => label === "auditBadge");

    const onOf = (name: string) =>
      manifest.drawings.find((drawing) => drawing.name === `badge.css.ts ${name}`)?.rows[0]?.on;

    expect(badges.map(({ shown }) => shown)).toEqual([
      "auditBadge in audit.test.ts",
      "auditBadge in audit.test.ts",
    ]);
    expect(new Set(badges.map(({ id }) => id)).size).toBe(2);
    expect([onOf("onWhite"), onOf("onGrey")]).toEqual(badges.map(({ id }) => [id]));
  });

  // A library's surface that an app writes again is one id: an audit finding on either names
  // both, as a build's sentence does.
  it("names a surface written alike in two packages by each definition", () => {
    const tag = Surface.own({ label: "auditTag", fill: "#fafafa", ink: "#171717" });
    const onTag = Look.make({ color: "#404040", on: [tag] });
    const [made] = definitionsOf(store()).filter(({ label }) => label === "auditTag");

    putSurface({
      ...(made ?? expect.fail("The surface was not held.")),
      label: "auditChip",
      module: undefined,
      stack: "Error: at\n    at /lib/node_modules/chips/chip.css.js:3:14",
    });

    const manifest = manifestOf({
      drawables: drawablesOf("app/tag.css.ts", exported({ onTag }), new WeakSet()),
      store: store(),
      definitions: definitionsOf(store()),
      rename: (classes) => classes,
      naming: hashed,
      moduleName: (id) => id.slice(id.lastIndexOf("/") + 1),
      report: [],
      stylesheet: null,
    });

    expect(manifest.surfaces.filter(({ id }) => id === made?.id)).toEqual([
      {
        id: made?.id,
        label: "auditTag",
        shown: "auditTag in audit.test.ts or auditChip in chip.css.js",
        kind: "own",
        scheme: null,
      },
    ]);
  });

  it("states a Surface.decor as one, with nothing to read and no probe", () => {
    const [drawing] = made().drawings.filter(({ name }) => name === "app/chip.css.ts track");

    expect(drawing?.rows.map(({ surface, statements }) => ({ surface, statements }))).toEqual([
      { surface: "~decor", statements: [{ kind: "contrast", branches: ["nothing"], probe: null }] },
    ]);
  });

  it("names a recipe's tables by case, and its rows by the cases that decide them", () => {
    const [drawing] = made().drawings.filter(({ name }) => name === "app/chip.css.ts chip");
    const [base, , , tables] = tablesOf(chip);

    expect(drawing?.base).toEqual(base.split(" "));
    expect(drawing?.tables).toEqual(
      tables.map(([variants, rows]) => ({
        variants,
        rows: Object.entries(rows).map(([value, classes]) => ({
          cases: [value],
          classes: classes.split(" ").filter((each) => each !== ""),
        })),
      })),
    );
    // The variant `shown` draws no class: the page cannot tell its cases apart, and holds an
    // element to what both state.
    expect(
      drawing?.rows.map(({ chosen, statements }) => ({
        chosen,
        statements: statements.map(({ branches }) => branches),
      })),
    ).toEqual([
      { chosen: { shown: "mark" }, statements: [["mark"]] },
      { chosen: { shown: "text" }, statements: [["text"]] },
    ]);
  });
});

describe("layout shift sessions", () => {
  const shift = (time: number, score: number, hadRecentInput = false) => ({
    time,
    score,
    hadRecentInput,
  });

  it("reports the worst burst and excludes recent input from scores and gaps", () => {
    expect(
      sessionScore([shift(0, 0.125), shift(999, 0.25), shift(1200, 1, true), shift(1999, 0.25)]),
    ).toBe(0.375);
  });

  it("starts a new window at five seconds even with consecutive shifts", () => {
    expect(
      sessionScore([0, 900, 1800, 2700, 3600, 4500, 5000].map((time) => shift(time, 0.125))),
    ).toBe(0.75);
  });
});
