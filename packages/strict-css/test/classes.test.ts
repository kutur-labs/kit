import type { Classed } from "../src/internal/classes.ts";

// Every key a look takes, classed by what a reader is owed (src/internal/classes.ts): each has one
// class, a key the W3C's data gains has none until one is written, and the run refuses each key
// a constructor writes or none does, with the class's sentence, where it is refused.
import { describe, expect, it } from "vitest";

import { generate } from "../scripts/properties.ts";
import * as Cond from "../src/Cond.ts";
import * as Contrast from "../src/Contrast.ts";
import * as Css from "../src/Css.ts";
import * as Focus from "../src/Focus.ts";
import * as Forced from "../src/Forced.ts";
import {
  animationKeys,
  classes,
  classOf,
  contexts,
  engineColored,
  guardedKeys,
} from "../src/internal/classes.ts";
import { constructed, groups, longhands } from "../src/internal/table.ts";
import * as Look from "../src/Look.ts";
import * as Motion from "../src/Motion.ts";
import * as Reveal from "../src/Reveal.ts";
import * as Surface from "../src/Surface.ts";
import * as TypeScale from "../src/TypeScale.ts";
import * as ViewTransition from "../src/ViewTransition.ts";
import { thrown } from "./thrown.ts";
import { untyped } from "./untyped.ts";

// The keys of a look: every longhand of the table and every group.
const keys = [...Object.keys(longhands), ...Object.keys(groups)];

// The keys with no class among some names.
const unclassed = (names: ReadonlyArray<string>): ReadonlyArray<string> =>
  names.filter((name) => !classOf.has(name));

// The members each module a sentence may name exports.
const modules = new Map(
  Object.entries({ Contrast, Focus, Forced, Motion, Reveal, Surface, TypeScale }).map(
    ([name, module]) => [name, new Set(Object.keys(module))],
  ),
);

describe("the class of every key", () => {
  it("is one of three, and each key of the table has exactly one", () => {
    const listed = classes.flatMap(([, names]) => [...names]);

    expect(unclassed(keys)).toEqual([]);
    expect(listed.filter((name, at) => listed.indexOf(name) !== at)).toEqual([]);
    expect(listed.filter((name) => !keys.includes(name))).toEqual([]);
    expect(new Set(classes.map(([classed]) => classed.class))).toEqual(
      new Set(["neutral", "constructed", "refused"]),
    );
  });

  // A key scripts/properties.ts would gain from a newer @webref/css is a longhand of `generate`
  // before it is a key of the committed table: it fails here until it is classed.
  it("is written for every longhand the W3C's data gives the table, and fails for one it lacks", () => {
    const rows = generate().rows.map((row) => row.name);

    expect(rows.length).toBeGreaterThan(400);
    expect(unclassed(rows)).toEqual([]);
    expect(unclassed([...rows, "readingDirectionOfTheFuture"])).toEqual([
      "readingDirectionOfTheFuture",
    ]);
  });

  it("gives each a reason, the criteria it can fail, and what reads a neutral one", () => {
    const missing = classes.flatMap(([classed, names]) => {
      // SAFETY: a class read as any class, whose sentences are text.
      const read: Classed = classed;

      return read.why === "" ||
        (read.class !== "neutral" && (read.by === "" || read.wcag === "")) ||
        (read.class === "neutral" && read.read === "")
        ? [names[0]]
        : [];
    });

    expect(missing).toEqual([]);
  });

  it("names, in each sentence of a constructor, members its modules export", () => {
    const named = [...classes.map(([classed]) => classed), ...contexts.map((one) => one.classed)]
      .flatMap((classed) => [...classed.by.matchAll(/\b([A-Z][A-Za-z]+)\.([a-z][A-Za-z]*)\b/g)])
      .filter(([, module = ""]) => modules.has(module));

    expect(named.length).toBeGreaterThan(10);
    expect(
      named.filter(([, module = "", member = ""]) => modules.get(module)?.has(member) !== true),
    ).toEqual([]);
  });

  it("is what the run refuses: a key a constructor writes, or none does, and no other", () => {
    const refusedByKey = classes.flatMap(([classed, names]) =>
      classed.class !== "neutral" && classed.form === "key"
        ? names.filter((name) => Object.hasOwn(longhands, name))
        : [],
    );

    expect(Object.keys(constructed).sort()).toEqual([...refusedByKey].sort());

    for (const name of refusedByKey) {
      expect(thrown(() => untyped(Look.make)({ [name]: "none" }))).toBe(
        `InvalidValue Look.make: the key ${JSON.stringify(name)} is not taken. It ${classOf.get(name)?.by ?? ""}.`,
      );
    }
  });
});

describe("a key where it is written beside a look's own fields", () => {
  it("refuses a text size in a frame, and a fill there for a Surface's state", () => {
    const frame = contexts.filter((one) => one.where === "frame").flatMap((one) => one.keys);

    expect(frame).toEqual(["fontSize", "backgroundColor", "backgroundImage"]);
    expect(
      thrown(() =>
        untyped(Motion.keyframes)({
          to: { fontSize: TypeScale.make({ body: "1rem" }).body },
        }),
      ),
    ).toMatch(
      /^InvalidValue Motion\.keyframes: the key "fontSize" is not taken\. Keyframes change no text size/,
    );
    expect(thrown(() => untyped(Motion.keyframes)({ to: { backgroundColor: "#fef08a" } }))).toMatch(
      /^InvalidValue Motion\.keyframes: the key "backgroundColor" is not taken\. Keyframes change no fill/,
    );
  });

  it("takes the keys of an animation in a part of a view transition and its pseudo-elements", () => {
    const hero = ViewTransition.make("classesHero", { group: { animationDuration: "300ms" } });
    const key = ViewTransition.pseudoElement(hero, "old");

    expect(animationKeys).toContain("animationDelay");
    expect(() =>
      Look.make({ [key]: { animationDuration: "1s", animationDelay: "-1s" } }),
    ).not.toThrow();
    // The same keys under any other pseudo-element are Motion.animations'.
    expect(thrown(() => untyped(Look.make)({ "::before": { animationDuration: "1s" } }))).toMatch(
      /^InvalidValue Look\.make: ::before: the key "animationDuration" is not taken\. It is written by Motion\.animations/,
    );
  });

  it("takes the color of an engine's pseudo-element from a Surface alone", () => {
    for (const pseudo of engineColored.filter((one) => !one.endsWith("()"))) {
      expect(thrown(() => untyped(Look.make)({ [pseudo]: { color: "#767676" } }))).toMatch(
        /is not taken\. The engine draws the pseudo-element in colors of its own/,
      );
    }
  });

  it("gives the keys that hide or move an element that takes focus to Focus.shown alone", () => {
    expect(guardedKeys).toEqual([
      "opacity",
      "scale",
      "zoom",
      "rotate",
      "translate",
      "transform",
      "clipPath",
      "offsetAnchor",
      "offsetDistance",
      "offsetPath",
      "offsetPosition",
      "offsetRotate",
    ]);
    expect(() =>
      Focus.shown({ scale: { rest: 1, [Cond.active]: 0.98 }, translate: Css.xy("-50%", 0) }),
    ).not.toThrow();
    expect(thrown(() => untyped(Focus.shown)({ color: "#171717" }))).toBe(
      'InvalidValue Focus.shown: the key "color" is not taken. It takes opacity, scale, zoom, rotate, translate, transform, clipPath and the offset keys: what hides or moves an element that takes focus.',
    );
  });
});
