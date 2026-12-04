// The runtime on effect/ui's own builders: how looks merge, what reaches the element, and what
// `Style` refuses in every build. A refusal here is a program the types reject, so each one is
// reached the way a real program reaches it: through a cast, or through a builder whose type was
// widened.

import type { Html } from "effect/ui/html";

import { describe, expect, it, vi } from "@effect/vitest";
import { Effect } from "effect";
import { View } from "effect/ui";
import * as UiButton from "effect/ui/kit/Button";

import * as Cond from "../src/Cond.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Sheet from "../src/Sheet.ts";
import * as Style from "../src/Style.ts";
import * as Token from "../src/Token.ts";
import { built, helper } from "./h.ts";
import { thrown } from "./thrown.ts";

// SAFETY: a test of what the runtime refuses hands it what the types would not: a class string
// where a look goes.
const forged = (text: string) => text as string & Look.Look<never>;

// SAFETY: as above, for a look the element's contract does not take.
const smuggled = <K extends string, S extends string>(look: Look.Look<K, S>) =>
  look as Look.Look<K, S> & Look.Look<never>;

const violation = (reason: Style.StyleViolation["reason"]) => `StyleViolation ${reason}`;

const ink = Look.make({ color: "#111111" });

const paper = Look.make({ color: "#eeeeee", backgroundColor: "#ffffff" });

const start = Look.make({ paddingInlineStart: "1rem" });

const both = Look.make({ paddingInline: "2rem" });

const dims = Look.make({ opacity: [1, Cond.state("disabled")(0.5)] });

const level = Token.dynamic("styleTestLevel", "%", 0);

const size = Token.dynamic("styleTestSize", "rem", 1);

// The custom property a dynamic property is registered under: what a look that reads it has in
// its stylesheet. `Style.set` writes the same name, or the look would not read the number.
const registered = (dynamic: typeof level | typeof size): string =>
  /@property (--[\w-]+)/.exec(Sheet.css(Look.make({ inlineSize: dynamic })))?.[1] ?? "";

const filled = Part.allow(Part.plain, ["backgroundColor"]);

const pressable = Part.deny(Part.facts({ states: { disabled: true } }), ["boxShadow"]);

// The classes of a look, as an element with that look alone carries them.
const classesOf = (h: Html.H<never>, ...looks: ReadonlyArray<Look.Items<Look.Look<string>>>) =>
  (built(h.div.pipe(Style.on(...looks))).attrs["class"] ?? "").split(" ");

// A sealed element as code that does not know it is sealed sees it: a helper that takes any
// element, a builder passed through a wider type.
const widened = (sealed: Html.Element<never, never, Html.Events, HTMLDivElement, "div">) => sealed;

describe("merging looks", () => {
  it.effect("keeps the later look's class for a key two looks set, and leaves a hole out", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const [color, background] = classesOf(h, paper);

      expect(classesOf(h, ink, false, paper, undefined)).toEqual([color, background]);
      expect(classesOf(h, paper, ink)).toEqual([classesOf(h, ink)[0], background]);
    }),
  );

  it.effect("removes a longhand when a look after it sets the longhand's group", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      expect(classesOf(h, start, both)).toEqual(classesOf(h, both));
    }),
  );

  it.effect("keeps a longhand set after its group beside the group", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      expect(classesOf(h, both, start)).toEqual([...classesOf(h, both), ...classesOf(h, start)]);
    }),
  );

  it.effect("takes a list among the looks as its looks, in their place", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      expect(classesOf(h, [ink, [false, paper]], undefined)).toEqual(classesOf(h, ink, paper));
      expect(
        built(h.button.pipe(Style.part(pressable, [[both, [dims]], false]))).attrs["class"],
      ).toBe(built(h.button.pipe(Style.part(pressable, [both, dims]))).attrs["class"]);
    }),
  );

  it.effect("writes neither a marker nor a tombstone to the element", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const element = built(h.button.pipe(Style.part(pressable, [both, dims])));

      expect(element.attrs["class"]).toMatch(/^[a-z]+\d[\da-z]* [a-z]+\d[\da-z]*$/);
    }),
  );
});

describe("a part", () => {
  it.effect("puts the caller's override after the component's looks", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const fill = Look.make({ backgroundColor: "#00ff00" });
      const element = built(h.div.pipe(Style.part(filled, [paper], [false, [fill]])));

      expect(element.attrs["class"]?.split(" ")).toEqual([
        classesOf(h, paper)[0],
        ...classesOf(h, fill),
      ]);
    }),
  );

  it.effect("keeps what the headless part writes, and seals the element after it", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      const element = built(
        h.button.pipe(
          Style.part(pressable, [dims], undefined, (element: UiButton.ButtonElement<never>) =>
            UiButton.Button(h, { props: { disabled: true }, element }),
          ),
        ),
      );

      const { class: classes, ...written } = element.attrs;

      expect(classes).toMatch(/^op\d[\da-z]*$/);
      expect(written).toEqual({ type: "button", "data-disabled": "", disabled: "" });
    }),
  );

  it.effect("takes the element first, so the part's function reads its type from it", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      // No annotation on `element`: the same call as above, with the builder as an argument.
      const element = built(
        Style.part(h.button, pressable, [dims], undefined, (element) =>
          UiButton.Button(h, { props: { disabled: true }, element }),
        ),
      );

      const closed = Style.part(h.div, filled, [paper], undefined, () => undefined);
      const { class: classes, ...written } = element.attrs;

      expect(classes).toMatch(/^op\d[\da-z]*$/);
      expect(written).toEqual({ type: "button", "data-disabled": "", disabled: "" });
      expect(closed).toBeUndefined();
      const fill = Look.make({ backgroundColor: "#00ff00" });

      expect(built(Style.part(h.div, filled, [paper], fill)).attrs["class"]).toBe(
        built(h.div.pipe(Style.part(filled, [paper], fill))).attrs["class"],
      );
    }),
  );

  it.effect(
    "holds a caller's look to both of its expressions, and the component's to the first",
    () =>
      Effect.gen(function* () {
        const h = yield* helper;
        const lifted = Look.make({ boxShadow: "none" });

        // The part denies boxShadow to a caller, and has no state but `disabled`.
        expect(built(h.button.pipe(Style.part(pressable, [lifted]))).attrs["class"]).toMatch(/^sh/);
        expect(thrown(() => h.button.pipe(Style.part(pressable, [dims], smuggled(lifted))))).toBe(
          violation("Denied"),
        );
        expect(
          thrown(() =>
            h.button.pipe(
              Style.part(
                pressable,
                [dims],
                smuggled(Look.make({ opacity: [Cond.state("open")(0)] })),
              ),
            ),
          ),
        ).toBe(violation("Denied"));
        // Each expression says its part once: the caller's does not repeat the facts.
        expect(
          JSON.stringify(pressable)
            .split(" ")
            .map((source) => source.includes("disabled")),
        ).toEqual([true, false]);
      }),
  );

  it.effect("draws nothing where the headless part returns no element", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      // As a closed panel's part does: it returns no element while its popup is unmounted.
      const panel =
        (mounted: boolean) =>
        (element: Html.Element<never, never, Html.Events, HTMLDivElement, "div">) =>
          mounted ? element : undefined;

      expect(h.div.pipe(Style.part(filled, [paper], undefined, panel(false)))).toBeUndefined();
      expect(
        built(h.div.pipe(Style.part(filled, [paper], undefined, panel(true))) ?? h.div).attrs[
          "class"
        ],
      ).toBe(classesOf(h, paper).join(" "));
    }),
  );
});

describe("a dynamic value", () => {
  it.effect("is written to the inline style with its unit, after the classes", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const element = built(h.div.pipe(Style.on(ink, Style.set(level, 40))));

      expect(element.attrs).toEqual({
        class: classesOf(h, ink)[0],
        style: `${registered(level)}:40%`,
      });
      expect(registered(level)).toMatch(/^--y[\da-z]{6}$/);
    }),
  );

  it.effect("keeps a number JavaScript writes with an exponent", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const element = built(h.div.pipe(Style.on(Style.set(size, 1e-7))));

      // A rem is a plain number times 1rem in the look, since `@property` takes no rem.
      expect(element.attrs["style"]).toBe(`${registered(size)}:1e-7`);
    }),
  );

  it("refuses a value that is no finite number", () => {
    expect(thrown(() => Style.set(level, Number.NaN))).toBe(violation("NotFinite"));
    expect(thrown(() => Style.set(level, Number.POSITIVE_INFINITY))).toBe(violation("NotFinite"));
  });

  it.effect("is the component's to set: a caller's override holds none", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const set = Style.set(level, 1);

      // SAFETY: the types refuse an assignment in an override; this is what a cast meets.
      const override = set as typeof set & Look.Look<never>;

      expect(thrown(() => h.div.pipe(Style.part(filled, [paper], override)))).toBe(
        violation("NotAToken"),
      );
    }),
  );

  it.effect("refuses text that is no assignment of a dynamic property", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      expect(thrown(() => h.div.pipe(Style.on(forged("=color:red"))))).toBe(violation("NotAToken"));
      expect(thrown(() => h.div.pipe(Style.on(forged("=--a:1;color:red"))))).toBe(
        violation("NotAToken"),
      );
    }),
  );
});

describe("the exits that write no seal", () => {
  it("gives the document's head the looks of <html>, merged", () => {
    const entry = Style.root(ink, paper);

    expect(entry._tag).toBe("HtmlClass");
    expect(entry.tokens.join(" ")).not.toContain(" ?");
    expect(entry.tokens.join(" ").split(" ")).toHaveLength(2);
  });

  it("gives the document's head the looks of <body>, as it does those of <html>", () => {
    const entry = Style.body(ink, [paper]);

    expect(entry._tag).toBe("BodyClass");
    expect(entry.tokens).toEqual(Style.root(ink, paper).tokens);
  });

  it.effect("refuses a class string where a look goes", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      const [, background = ""] = classesOf(h, paper);

      // The last is a look's own class with another word after it, as `look + " prose"` gives.
      for (const text of ["mt-4", "flex", `${background} prose`]) {
        expect(
          thrown(() => h.div.pipe(Style.on(forged(text)))),
          text,
        ).toBe(violation("NotAToken"));
        expect(
          thrown(() => h.div.pipe(Style.part(filled, [paper], forged(text)))),
          text,
        ).toBe(violation("NotAToken"));
      }
    }),
  );

  it.effect("refuses a look that reads a state on an element with no part", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      expect(thrown(() => h.div.pipe(Style.on(smuggled(dims))))).toBe(violation("Denied"));
      expect(thrown(() => Style.root(smuggled(dims)))).toBe(violation("Denied"));
      // The same look on a part that has the state.
      expect(built(h.button.pipe(Style.part(pressable, [dims]))).attrs["class"]).toMatch(
        /^op\d[\da-z]*$/,
      );
    }),
  );

  it.effect("refuses a denied key again after refusing it once", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const shadow = smuggled(Look.make({ boxShadow: "none" }));
      const drawn = () => h.button.pipe(Style.part(pressable, [ink], shadow));

      expect(thrown(drawn)).toBe(violation("Denied"));
      expect(thrown(drawn)).toBe(violation("Denied"));
    }),
  );
});

describe("an element that is not bare", () => {
  it.effect("refuses looks on an element that has a class, a style or a hook", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      expect(thrown(() => h.div.class("mine").pipe(Style.on(ink)))).toBe(violation("NotBare"));
      expect(thrown(() => h.div.style({ color: "red" }).pipe(Style.on(ink)))).toBe(
        violation("NotBare"),
      );
      expect(thrown(() => h.div.forward((node) => node).pipe(Style.on(ink)))).toBe(
        violation("NotBare"),
      );
      // @ts-expect-error an element takes its looks once
      expect(thrown(() => h.div.pipe(Style.on(ink), Style.on(paper)))).toBe(violation("NotBare"));
      // An attribute that is neither is no objection.
      expect(built(h.div.attr("hidden", "").pipe(Style.on(ink))).attrs["hidden"]).toBe("");
    }),
  );
});

describe("the seal", () => {
  const sealedBy = (h: Html.H<never>) => widened(h.div.pipe(Style.on(ink, paper)));

  it.effect("lets attributes, properties and children through", () =>
    Effect.gen(function* () {
      const h = yield* helper;

      const element = built(
        sealedBy(h).attr("hidden", "").attrs({ title: "x" }).prop("value", "v").children("text"),
      );

      expect(element.attrs).toMatchObject({ hidden: "", title: "x" });
      expect(element.attrs["class"]?.split(" ")).toEqual(classesOf(h, ink, paper));
    }),
  );

  it.effect("throws when the element is built with a class or a style written after it", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const [color = ""] = classesOf(h, paper);

      type Widened = ReturnType<typeof widened>;

      const writes: ReadonlyArray<[string, (sealed: Widened) => Widened]> = [
        [".class", (sealed) => sealed.class("x")],
        [".style", (sealed) => sealed.style({ color: "red" })],
        ["attr class", (sealed) => sealed.attr("class", "x")],
        ["attr class, the same tokens and a space", (sealed) => sealed.attr("class", `${color} `)],
        ["attrs style", (sealed) => sealed.attrs({ style: "color:red" })],
        ["prop className", (sealed) => sealed.prop("className", "x")],
        ["prop classList", (sealed) => sealed.prop("classList", "x")],
        ["props style", (sealed) => sealed.props({ style: "color:red" })],
        ["a hook that writes", (sealed) => sealed.forward((node) => node.class("x"))],
        // effect/ui folds the case of an attribute's name when it writes the element.
        ["attr Style", (sealed) => sealed.attr("Style", "box-shadow:none")],
        ["attrs STYLE", (sealed) => sealed.attrs({ STYLE: "box-shadow:none" })],
        ["attr CLASS", (sealed) => sealed.attr("CLASS", "mine")],
        ["attrs Class", (sealed) => sealed.attrs({ Class: "mine" })],
        // A property that is set, whatever to: `className = null` writes the class "null".
        ["prop className, null", (sealed) => sealed.prop("className", null)],
      ];

      for (const [name, write] of writes) {
        expect(
          thrown(() => built(write(sealedBy(h)))),
          name,
        ).toBe(violation("Sealed"));
      }
    }),
  );
});

describe("an attribute named in another case", () => {
  it.effect(
    "is the class or the style still: it is not on a bare element, and not on a sealed one",
    () =>
      Effect.gen(function* () {
        const h = yield* helper;

        expect(thrown(() => h.div.attr("CLASS", "mine").pipe(Style.on(ink)))).toBe(
          violation("NotBare"),
        );
        expect(thrown(() => h.div.attrs({ Style: "color:red" }).pipe(Style.on(ink)))).toBe(
          violation("NotBare"),
        );
        // What the page would have got: effect/ui writes `Style` as the style attribute.
        expect(built(h.div.attr("Style", "color:red")).attrs).toEqual({ Style: "color:red" });
      }),
  );
});

describe("a part that writes a class", () => {
  it.effect("is refused: a part's classes are held in a layer the looks never merged", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      const drawn = widened(h.div.pipe(Style.on(ink)));

      // What effect/ui holds of a headless part that calls `.class(...)` on its element.
      const layered = View.withFields(drawn, {
        owned: [
          {
            owner: { path: "/Mine", depth: 0 },
            handlers: {},
            eventOptions: {},
            refKey: undefined,
            mount: undefined,
            tokens: { class: "mine" },
          },
        ],
      });

      expect(built(drawn).attrs["class"]).toBe(classesOf(h, ink)[0]);
      expect(thrown(() => built(layered))).toBe(violation("Sealed"));
    }),
  );
});

describe("two copies of the package", () => {
  it.effect("exchange looks and dynamic values, and share the error's tag", () =>
    Effect.gen(function* () {
      const h = yield* helper;
      // A second instance of the module, as a duplicated dependency gives a bundle.
      vi.resetModules();

      const copy = yield* Effect.promise(() => import("../src/Style.ts"));

      expect(copy.StyleViolation).not.toBe(Style.StyleViolation);
      expect(built(h.div.pipe(Style.on(ink, copy.set(level, 40)))).attrs["style"]).toBe(
        `${registered(level)}:40%`,
      );
      expect(thrown(() => copy.set(level, Number.NaN))).toBe(violation("NotFinite"));
      expect(thrown(() => built(widened(h.div.pipe(copy.on(ink))).class("x")))).toBe(
        violation("Sealed"),
      );
    }),
  );
});
