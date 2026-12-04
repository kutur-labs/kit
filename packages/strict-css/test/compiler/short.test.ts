// Short names. The claim that matters: a build that renames every class, key and fact changes
// no decision. A part refuses under short names exactly the looks it refuses under hashed ones,
// and an element gets the same classes, renamed.

import { fileURLToPath } from "node:url";

import { describe, expect, it, layer as shared } from "@effect/vitest";
import { Context, Effect, Layer } from "effect";

import { assemble, compile, type Compiled } from "../../src/internal/compiler.ts";
import { layer } from "../../src/internal/evaluator-node.ts";
import { leaves, Node } from "../../src/internal/serialize.ts";
import * as Look from "../../src/Look.ts";
import * as Style from "../../src/Style.ts";
import { built, helper } from "../h.ts";
import { thrown } from "../thrown.ts";
import { table } from "./table.ts";

const fixtures = ["button", "popover"].map((name) =>
  fileURLToPath(new URL(`../fixtures/${name}.css.ts`, import.meta.url)),
);

// Node runs a module once, so the fixtures are compiled once for every test that reads them.
class Fixture extends Context.Service<Fixture, Compiled>()("test/short/Fixture") {}

const fixture = Layer.effect(Fixture, compile(fixtures).pipe(Effect.provide(layer)));

const short = { names: "short", prefix: "", avoid: [], from: undefined } as const;

const leavesOf = (compiled: Compiled) =>
  compiled.modules.flatMap((module) => module.exports.flatMap(([, node]) => leaves(node)));

// What `Style.part` does with a part and a look given as the component's own or as a caller's:
// the classes the element gets, or the refusal.
const drawn = Effect.gen(function* () {
  const h = yield* helper;

  return (part: string, look: string, place: "own" | "over"): string => {
    let classes = "";

    const refusal = thrown(() => {
      const own = place === "own" ? [look] : [];
      const over = place === "over" ? look : undefined;

      // SAFETY: a compiled module's exports are text. `Style` takes them under their opaque
      // types, which a test that reads a compiler's output has no way to name.
      const element = h.div.pipe(Style.part(part as never, own as never, over as never));

      classes = built(element).attrs["class"] ?? "";
    });

    return refusal === "nothing" ? classes : refusal.replace(/ .*$/, "");
  };
});

shared(fixture)("short names of the fixture components", (it) => {
  it.effect("change no decision of a part and no class of an element", () =>
    Effect.gen(function* () {
      const compiled = yield* Fixture;
      const { names, rename } = yield* assemble(compiled, short);
      const draw = yield* drawn;
      const all = leavesOf(compiled);
      const looks = all.flatMap((leaf) => (Node.$is("Look")(leaf) ? [leaf.text] : []));
      const parts = all.flatMap((leaf) => (Node.$is("Part")(leaf) ? [leaf.text] : []));

      const renamed = (classes: string): string =>
        classes
          .split(" ")
          .map((token) => names?.classes[token] ?? token)
          .join(" ");

      const cases = parts.flatMap((part) =>
        looks.flatMap((look) => (["own", "over"] as const).map((place) => ({ part, look, place }))),
      );

      const hashed = cases.map(({ part, look, place }) => renamed(draw(part, look, place)));

      const shortened = cases.map(({ part, look, place }) =>
        draw(rename.part(part), rename.look(look), place),
      );

      expect(shortened).toEqual(hashed);
      // Both kinds of outcome are among the cases, so the comparison can see either change.
      expect(hashed.filter((outcome) => outcome === "StyleViolation").length).toBeGreaterThan(20);
      expect(hashed.filter((outcome) => /^[a-zA-Z]+\d/.test(outcome)).length).toBeGreaterThan(20);
    }),
  );

  it.effect(
    "put the prefix before every class and custom property, and skip a class to avoid",
    () =>
      Effect.gen(function* () {
        const compiled = yield* Fixture;
        const plain = yield* assemble(compiled, short);
        const prefixed = yield* assemble(compiled, { ...short, prefix: "kit", avoid: ["kita0"] });

        const classes = Array.from(
          prefixed.css.matchAll(/\.([A-Za-z]+\d[\da-z]*)/g),
          ([, name = ""]) => name,
        );

        const customs = Array.from(prefixed.css.matchAll(/--[\w-]+/g), ([name]) => name);

        expect(plain.css).toContain(".a0{");
        expect(classes.length).toBeGreaterThan(20);
        expect(classes.filter((name) => !name.startsWith("kit"))).toEqual([]);
        expect(classes).not.toContain("kita0");
        // The variables effect/ui/kit writes keep their names; every other one is the build's.
        expect([...new Set(customs.filter((name) => !/^--kit[a-z]+$/.test(name)))].sort()).toEqual([
          "--anchor-width",
          "--transform-origin",
        ]);
      }),
  );
});

describe("short names", () => {
  it.effect("give the commonest key and class the shortest name", () =>
    Effect.gen(function* () {
      const { css } = yield* assemble(yield* compile(["m"]), short);

      // display is set three times and opacity once; grid twice and flex once.
      expect(css).toBe("@layer sc{.a0{display:grid}.a1{display:flex}.b0{opacity:1}}");
    }).pipe(
      Effect.provide(
        table({
          m: () => ({
            one: Look.make({ display: "grid", opacity: 1 }),
            two: Look.make({ display: "grid" }),
            three: Look.make({ display: "flex" }),
          }),
        }),
      ),
    ),
  );

  it.effect("keep a group's removal of a longhand an earlier look set", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const compiled = yield* compile(["m"]);
      const { rename } = yield* assemble(compiled, short);

      const [start = "", inline = ""] = compiled.modules.flatMap((module) =>
        module.exports.flatMap(([, node]) =>
          leaves(node).flatMap((leaf) => (Node.$is("Look")(leaf) ? [rename.look(leaf.text)] : [])),
        ),
      );

      // SAFETY: a compiled module's exports are text. `Style` takes them under their opaque
      // types, which a test that reads a compiler's output has no way to name.
      const classes = (...looks: ReadonlyArray<string>) =>
        built(h.div.pipe(Style.on(...(looks as ReadonlyArray<never>)))).attrs["class"];

      // Two classes for the longhand over its group; the group alone when it comes later.
      expect(classes(inline, start)?.split(" ")).toHaveLength(2);
      expect(classes(start, inline)).toBe(inline.split(" ")[0]);
    }).pipe(
      Effect.provide(
        table({
          m: () => ({
            start: Look.make({ paddingInlineStart: "1px" }),
            inline: Look.make({ paddingInline: "2px" }),
          }),
        }),
      ),
    ),
  );

  it.effect("refuse a class the names of another build do not have", () =>
    Effect.gen(function* () {
      const first = yield* assemble(yield* compile(["m"]), short);

      const second = yield* Effect.flip(
        assemble(yield* compile(["m", "late"]), { ...short, from: first.names }),
      );

      expect(second.message).toMatch(
        /^The class op\w+ has no short name from the build that wrote the stylesheet\. Build both with vite build --app, pass names\.from the client build's \.vite\/strict-css\.json, or set names: "hash"\.$/,
      );
    }).pipe(
      Effect.provide(
        table({
          m: () => ({ look: Look.make({ display: "grid" }) }),
          late: () => ({ look: Look.make({ opacity: 0.25 }) }),
        }),
      ),
    ),
  );
});
