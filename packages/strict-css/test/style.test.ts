// The runtime: what `Style.on` draws, what it refuses, and what the seal holds after it. Every
// refusal here is of a program the types refuse (test/types), met behind a cast, so the calls
// that are refused go through `loose`.
import { it as effectIt } from "@effect/vitest";
import { Cause, Effect } from "effect";
import { View } from "effect/ui";
import * as UiButton from "effect/ui/kit/Button";
import * as UiInput from "effect/ui/kit/Input";
import * as UiSeparator from "effect/ui/kit/Separator";
import * as UiToggle from "effect/ui/kit/Toggle";
import { describe, expect, it } from "vitest";

import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Style from "../src/Style.ts";
import * as Token from "../src/Token.ts";
import { built, h, rendered } from "./h.ts";
import { thrown } from "./thrown.ts";
import { classOf, untyped } from "./untyped.ts";

const facts = Part.facts({ states: { selected: true, side: ["top", "bottom"] } });

const part = Part.make(facts, { deny: ["boxShadow"] });

const percent = Token.dynamic("styleTestPercent", { unit: "%", initial: 0 });

const card = Look.make({ display: "grid" });

const tab = Recipe.make(part, {
  base: Look.make({ color: "#000001" }),
  variants: {
    tone: Recipe.withDefault({ plain: Look.empty, loud: Look.make({ color: "#000002" }) }, "plain"),
    size: Recipe.optional({ sm: Look.make({ gap: "1px" }) }),
    on: Recipe.flag(Look.make({ opacity: 0.5 })),
  },
  // Tone and on decide the colour together: one table of two variants.
  compound: { loudOn: { when: { tone: "loud", on: true }, look: Look.make({ color: "#000003" }) } },
  dynamic: { percent },
});

const plain = Recipe.make(part, { base: Look.make({ color: "#000001" }) });

const all = { tone: undefined, size: undefined, on: undefined } as const;

const loose = untyped(Style.on);

// The builder a chain of `h.div` returns.
type Bare = ReturnType<typeof h.div.attr>;

// `Style.on` takes `h` and a tag, so an element written to before it is one a record made by
// hand holds: the one way left to give it one.
const given = (element: Bare, target: Look.Any | Recipe.Any) =>
  loose({ div: element }, "div", target, {});

const attrsOf = <Handlers, Node>(builder: View.ElementBuilder<never, unknown, Handlers, Node>) =>
  built(builder).attrs;

describe("Style.on", () => {
  it("draws the element h makes for the tag, with the recipe's classes and its dynamic property", () => {
    const attrs = attrsOf(Style.on(h, "div", tab, { props: { ...all, percent: 40 } }));

    expect(attrs["style"]).toMatch(/^--y\w+:40%$/);
    expect(Object.keys(attrs)).toEqual(["class", "style"]);
    expect(attrsOf(Style.on(h, "div", card))).toEqual({ class: classOf(card) });
    expect(built(Style.on(h, "section", card)).tag).toBe("section");
  });

  // A recipe that draws nothing gives the element no class attribute: an empty one is still an
  // attribute, in the page's HTML and to a selector such as `[class]`.
  it("writes no class attribute for a recipe that draws nothing", () => {
    const nothing = Recipe.make(part, { base: Look.empty });

    expect(attrsOf(Style.on(h, "div", nothing, {}))).toEqual({});
    expect(attrsOf(Style.on(h, "div", Look.empty))).toEqual({});
  });

  it("reads a prop given as undefined as the prop left out", () => {
    expect(attrsOf(loose(h, "div", tab, { props: { percent: 1 } }))).toEqual(
      attrsOf(Style.on(h, "div", tab, { props: { ...all, percent: 1 } })),
    );
  });

  it("applies the part between the check and the seal, and keeps what the part writes", () => {
    const drawn = Style.on(h, "div", tab, {
      props: { ...all, percent: 5 },
      part: (element) => element.attr("data-selected", "").attr("id", "a").children("text"),
    });

    const node = built(drawn);

    expect(node.attrs).toEqual({
      "data-selected": "",
      id: "a",
      class: attrsOf(Style.on(h, "div", tab, { props: { ...all, percent: 5 } }))["class"],
      style: node.attrs["style"],
    });
    expect(node.attrs["style"]).toMatch(/^--y\w+:5%$/);
    expect(node.children).toHaveLength(1);
  });

  it("takes the element a part returns as it was lent, with nothing written", () => {
    expect(attrsOf(Style.on(h, "div", card, { part: (element) => element }))).toEqual({
      class: classOf(card),
    });
  });

  it("draws nothing where the part gives no element", () => {
    expect(Style.on(h, "div", plain, { part: () => undefined })).toBeUndefined();
  });

  // What a part returns is the element it was lent: the types refuse most of these
  // (test/messages/errs.ts), and a build refuses each. The lent element is found by the hook it
  // was lent with, which no other element holds.
  it.each([
    ["an element of another tag", () => h.span],
    ["another element of the tag", () => h.div.attr("id", "other")],
    ["what is no element", () => "text"],
    ["an object that is no builder", () => ({ owned: [], elementAttrs: {} })],
    ["a built element", (lent: Bare) => View.build(lent, [])],
    ["an element drawn before", () => Style.on(h, "div", plain)],
    [
      "an element of the tag that holds the lent one",
      (lent: Bare) => h.div.attr("id", "outer").children(lent),
    ],
    ["an element of another tag that holds it", (lent: Bare) => h.span.children(lent)],
    ["an element that holds it two deep", (lent: Bare) => h.div.children(h.p.children(lent))],
    [
      "an element drawn before that holds it",
      (lent: Bare) => Style.on(h, "div", plain).children(lent),
    ],
    [
      "an element with a hook of its own that holds it",
      (lent: Bare) => h.div.forward((node) => node).children(lent),
    ],
  ])("refuses a part that returns %s", (_, part) => {
    expect(thrown(() => loose(h, "div", card, { part }))).toBe('StyleError NotBare {"tag":"div"}');
  });

  it("refuses the element lent to another call of the tag", () => {
    const drawn = () =>
      Style.on(h, "div", card, {
        part: (outer) => {
          loose(h, "div", plain, { part: () => outer });

          return outer;
        },
      });

    expect(thrown(drawn)).toBe('StyleError NotBare {"tag":"div"}');
  });

  // The class and the style are the recipe's. A part of effect/ui/kit writes neither to the
  // builder: its class is a layer's, and its style is written where the element is built.
  it.each([
    ["a style", (element: Bare) => element.style({ translate: "1px" })],
    ["a style as an attribute", (element: Bare) => element.attr("style", "color:red")],
    ["a class", (element: Bare) => element.class("x")],
    ["a class as an attribute", (element: Bare) => element.attr("CLASS", "x")],
  ])("refuses a part that writes %s to the element it is lent", (_, part) => {
    expect(thrown(() => loose(h, "div", tab, { props: { ...all, percent: 5 }, part }))).toBe(
      'StyleError NotBare {"tag":"div"}',
    );
  });

  // The seal is the lent element's first hook and is moved behind the part's, so it runs before
  // them: a part of the kit writes a state and an inline style in a hook, where the element is
  // built, and the seal run after such a hook would refuse what the part wrote.
  it("runs the seal before the hooks a part sets, in the order the part set them", () => {
    const order: Array<string> = [];

    const drawn = loose(h, "div", plain, {
      part: (lent: Bare) =>
        lent
          .forward((node) => {
            order.push("first");

            return node.attr("data-selected", String(node.elementAttrs["data-side"]));
          })
          .forward((node) => {
            order.push("second");

            return node.attr("data-side", "top").style({ translate: "1px" });
          }),
    });

    expect(attrsOf(drawn)).toEqual({
      class: classOf(plain),
      "data-side": "top",
      style: "translate:1px",
      "data-selected": "top",
    });
    expect(order).toEqual(["second", "first"]);
  });

  // The seal is the lent element's hook from the start, and is in force once the element is
  // drawn: built before, inside the part, the lent element is the one `h` made and what the
  // part wrote to it so far.
  it("builds the lent element with no class where a part builds it before returning it", () => {
    const early: Array<unknown> = [];

    const drawn = loose(h, "div", card, {
      part: (lent: Bare) => {
        const titled = lent.attr("title", "a");

        early.push(View.build(titled, []).attrs);

        return titled;
      },
    });

    expect(early).toEqual([{ title: "a" }]);
    expect(attrsOf(drawn)).toEqual({ title: "a", class: classOf(card) });
  });

  it("draws one builder the same each time it is built", () => {
    const drawn = Style.on(h, "button", card, {
      part: (element) => UiButton.Button(h, { element }),
    });

    expect(attrsOf(drawn)).toEqual(attrsOf(drawn));
    expect(attrsOf(drawn)["class"]).toBe(classOf(card));
  });

  it("places the drawn element with wrap, sealed, at any depth", () => {
    const framed = built(Style.on(h, "div", card, { wrap: (drawn) => h.section.children(drawn) }));

    const nested = built(
      Style.on(h, "div", card, {
        wrap: (drawn) => h.section.children(h.p.children("before"), h.article.children(drawn)),
      }),
    );

    expect(framed.tag).toBe("section");
    expect(framed.children).toMatchObject([{ tag: "div", attrs: { class: classOf(card) } }]);
    expect(nested.children).toMatchObject([
      { tag: "p" },
      { tag: "article", children: [{ tag: "div", attrs: { class: classOf(card) } }] },
    ]);
  });

  it("refuses what wrap writes to the element it places", () => {
    expect(
      thrown(() =>
        built(
          loose(h, "div", card, {
            wrap: (drawn: typeof h.div) => h.section.children(drawn.class("x")),
          }),
        ),
      ),
    ).toBe('StyleError Resealed {"tag":"div"}');
  });

  // A scrollbar of effect/ui/kit takes its thumb as a second element: it writes the thumb's
  // states and its inline length in a hook, and places it. The hook runs before the seal's.
  it("lets what wrap hands the drawn element to write its states and its inline style", () => {
    const decorate = (thumb: Bare) =>
      thumb
        .attr("data-selected", "")
        .forward((node: Bare) => node.attr("style", "height:var(--thumb)"));

    const scrollbar = built(
      loose(h, "div", plain, {
        wrap: (drawn: Bare) => Style.on(h, "div", card).children(decorate(drawn)),
      }),
    );

    expect(scrollbar.attrs).toEqual({ class: classOf(card) });
    expect(scrollbar.children).toMatchObject([
      {
        tag: "div",
        attrs: { class: classOf(plain), "data-selected": "", style: "height:var(--thumb)" },
      },
    ]);
  });

  it("refuses a class what wrap hands the drawn element to writes over the recipe's", () => {
    expect(
      thrown(() =>
        built(
          loose(h, "div", card, {
            wrap: (drawn: Bare) =>
              h.section.children(drawn.forward((node: Bare) => node.attr("class", "x"))),
          }),
        ),
      ),
    ).toBe('StyleError Resealed {"tag":"div"}');
  });

  it("holds the drawn element to its seal before wrap is given it", () => {
    const drawn: Bare = loose(h, "div", plain, {
      wrap: (inner: Bare) => h.section.children(inner),
    });

    expect(thrown(() => built(drawn.attr("style", "color:red")))).toBe(
      'StyleError Resealed {"tag":"div"}',
    );
    expect(thrown(() => built(drawn.attr("data-selected", "")))).toBe(
      'StyleError Resealed {"tag":"div"}',
    );
  });

  // The types refuse the first three (test/messages/errs.ts). The last they take: a child that
  // may be there has the requirements of one that is.
  it.each([
    ["another element", () => h.section],
    ["an element drawn before", () => Style.on(h, "div", card)],
    ["the element itself, placed in nothing", (drawn: typeof h.div) => drawn],
    [
      "an element that leaves the drawn one out",
      (drawn: typeof h.div) => h.section.children(...[drawn].slice(1)),
    ],
  ])("refuses a wrap that returns %s", (_, wrap) => {
    expect(thrown(() => built(loose(h, "div", card, { wrap })))).toBe(
      'StyleError Unplaced {"tag":"div"}',
    );
  });

  // One builder is built once for each place a view puts it in, and each is asked anew.
  it("asks of every build whether the element was placed", () => {
    let place = true;

    const drawn = Style.on(h, "div", card, {
      wrap: (lent) => h.section.children(place ? lent : undefined),
    });

    expect(built(drawn).tag).toBe("section");

    place = false;

    expect(thrown(() => built(drawn))).toBe('StyleError Unplaced {"tag":"div"}');
  });

  it.each([
    [
      "a case the variant lacks",
      () => loose(h, "div", tab, { props: { tone: "LOUD", percent: 1 } }),
      'UnknownCase {"variants":["tone","on"],"props":{"tone":"LOUD","percent":1}}',
    ],
    [
      // `{}.constructor.name` is a string: read through the prototype it would be a class.
      "members of a prototype as cases",
      () => loose(h, "div", tab, { props: { tone: "constructor", on: "name", percent: 1 } }),
      'UnknownCase {"variants":["tone","on"],"props":{"tone":"constructor","on":"name","percent":1}}',
    ],
    [
      "a flag given as text",
      () => loose(h, "div", tab, { props: { on: "yes", percent: 1 } }),
      'UnknownCase {"variants":["tone","on"],"props":{"on":"yes","percent":1}}',
    ],
    [
      "a dynamic prop that is no finite number",
      () => loose(h, "div", tab, { props: { percent: Number.NaN } }),
      'NotFinite {"prop":"percent"}',
    ],
    ["a dynamic prop left out", () => loose(h, "div", tab, {}), 'NotFinite {"prop":"percent"}'],
    ["a class string as a look", () => loose(h, "div", "card", {}), 'Uncompiled {"given":"card"}'],
    ["a look a build left out", () => loose(h, "div", undefined, {}), "Uncompiled {}"],
    [
      "a look that reads a fact, which no build draws alone",
      () => loose(h, "div", Look.make({ opacity: { rest: 1, [facts.states.selected]: 0 } }), {}),
      'Uncompiled {"given":{}}',
    ],
    [
      // A compiled recipe holds an expression there. A text has no `test` to call.
      "an override over a recipe whose contract a cast made a text",
      () => loose(h, "div", ["a0", "^O"], { override: "Oc9" }),
      'Denied {"override":"Oc9"}',
    ],
    ["what is no element", () => loose({ div: {} }, "div", card, {}), 'NotBare {"tag":"div"}'],
    ["a tag h has no element for", () => loose(h, "blink", card, {}), 'NotBare {"tag":"blink"}'],
    ["an element with a class", () => given(h.div.class("x"), card), 'NotBare {"tag":"div"}'],
    [
      "an element with a class written as a DOM property",
      () => given(h.div.prop("className", "x"), card),
      'NotBare {"tag":"div"}',
    ],
    [
      "an element with a style written as a DOM property",
      () => given(h.div.props({ style: "color: red" }), card),
      'NotBare {"tag":"div"}',
    ],
    [
      "a look that reads a dynamic property, which a recipe that lists it draws",
      () => loose(h, "div", Look.make({ inlineSize: percent }), {}),
      'Uncompiled {"given":{}}',
    ],
    [
      "an element with a style",
      () => given(h.div.style({ color: "red" }), card),
      'NotBare {"tag":"div"}',
    ],
    [
      "an element with a forward hook",
      () =>
        given(
          h.div.forward((node) => node),
          card,
        ),
      'NotBare {"tag":"div"}',
    ],
    [
      "an element that came with a state of the part",
      () => given(h.div.attr("data-selected", ""), plain),
      'NotBare {"tag":"div"}',
    ],
    [
      "an element drawn already",
      () => given(Style.on(h, "div", card), card),
      'NotBare {"tag":"div"}',
    ],
    [
      "an element with any other attribute: it is written after",
      () => given(h.div.attr("id", "a"), card),
      'NotBare {"tag":"div"}',
    ],
  ])("refuses %s", (_, run, refusal) => {
    expect(thrown(() => built(run()))).toBe(`StyleError ${refusal}`);
  });

  // The rows under a case have no prototype. Read through one, `__proto__` twice is `null`,
  // and the third read would throw a TypeError in place of the refusal.
  it("refuses a prototype's own name as a case, at any depth of a table", () => {
    const deep = Recipe.make(part, {
      base: Look.empty,
      variants: { x: Recipe.flag(), y: Recipe.flag(), z: Recipe.flag() },
      compound: { all: { when: { x: true, y: true, z: true }, look: card } },
    });

    expect(
      thrown(() => loose(h, "div", deep, { props: { x: "__proto__", y: "__proto__", z: "q" } })),
    ).toBe(
      'StyleError UnknownCase {"variants":["x","y","z"],"props":{"x":"__proto__","y":"__proto__","z":"q"}}',
    );
  });

  // A kit component sets a `forward` hook on the element it is given. `Style.on` makes the
  // element, so the component is given as `part`; one applied before is met only in a record
  // made by hand, and is refused there.
  it("takes a kit component as `part`, and refuses an element one decorated before", () => {
    expect(thrown(() => loose({ button: UiButton.Button(h) }, "button", card, {}))).toBe(
      'StyleError NotBare {"tag":"button"}',
    );

    const button = attrsOf(
      Style.on(h, "button", card, { part: (element) => UiButton.Button(h, { element }) }),
    );

    expect(button["type"]).toBe("button");
    expect(button["class"]).toBe(classOf(card));
  });

  // Each sets a hook on the element it is given and returns a type of its own: what it returns
  // is still the lent element, and its hook runs after the seal's.
  it("takes other components of the kit as `part`: a toggle, a separator and an input", () => {
    const toggle = attrsOf(
      Style.on(h, "button", card, {
        part: (element) => UiToggle.Toggle(h, { element, props: { pressed: true } }),
      }),
    );

    const separator = attrsOf(
      Style.on(h, "div", card, {
        part: (element) =>
          UiSeparator.Separator(h, { element, props: { orientation: "vertical" } }),
      }),
    );

    const input = attrsOf(
      Style.on(h, "input", card, {
        part: (element) => UiInput.Input(h, { element, props: { value: "a", disabled: true } }),
      }),
    );

    expect(toggle).toMatchObject({ "aria-pressed": "true", class: classOf(card) });
    expect(separator).toMatchObject({ "aria-orientation": "vertical", class: classOf(card) });
    expect(input).toMatchObject({ disabled: "", class: classOf(card) });
  });
});

describe("the seal", () => {
  const sealed = () =>
    Style.on(h, "div", plain, { part: (element) => element.attr("data-side", "top") });

  // Each write is one the sealed element's type refuses, so it is made on the builder's own type.
  const write = (after: (drawn: Bare) => Bare) => () => built(after(untyped(sealed)()));

  it.each([
    ["class", write((drawn) => drawn.class("x"))],
    ["an upper-case CLASS attribute", write((drawn) => drawn.attr("CLASS", "x"))],
    ["style", write((drawn) => drawn.style({ boxShadow: "none" }))],
    ["a class among other attributes", write((drawn) => drawn.attrs({ id: "a", class: "x" }))],
    ["the class taken off", write((drawn) => drawn.attr("class", undefined))],
    ["className as a property", write((drawn) => drawn.prop("className", "x"))],
    ["classList as a property", write((drawn) => drawn.props({ classList: "x" }))],
    [
      // The DOM property that writes every `data-*` attribute, a state of the part among them.
      "dataset as a property",
      write((drawn) => drawn.prop("dataset", { selected: "" })),
    ],
    [
      "a class written in a forward hook",
      write((drawn) => drawn.forward((node) => node.class("x"))),
    ],
    ["a state of the part", write((drawn) => drawn.attr("data-selected", ""))],
    ["a state of the part, changed", write((drawn) => drawn.attr("data-side", "bottom"))],
    ["a state of the part, taken off", write((drawn) => drawn.attr("data-side", undefined))],
    [
      // `View.withFields` writes a builder's fields with no method: the seal reads the fields.
      "attributes written as a field",
      write((drawn) => View.withFields(drawn, { elementAttrs: { class: "x" } })),
    ],
    [
      // A part of effect/ui applied to a drawn element keeps its class tokens in a layer of its
      // own, beside the element's attributes: the seal reads the layers too.
      "a class in a part's own layer",
      write((drawn) =>
        untyped(View.withFields)(drawn, {
          owned: [{ handlers: {}, eventOptions: {}, tokens: { class: "x" } }],
        }),
      ),
    ],
  ])("refuses %s written after", (_, run) => {
    expect(thrown(run)).toBe('StyleError Resealed {"tag":"div"}');
  });

  // A kit component given a drawn element sets its hook on it: the hook writes `type`, which
  // the seal does not hold.
  it("takes a kit component applied after, whose hook writes other attributes", () => {
    const attrs = attrsOf(UiButton.Button(h, { element: Style.on(h, "button", card) }));

    expect(attrs["type"]).toBe("button");
    expect(attrs["class"]).toBe(classOf(card));
  });

  it("takes every other attribute, and children", () => {
    const element = built(sealed().attr("id", "a").attr("data-testid", "b").children("text"));

    expect(element.attrs["id"]).toBe("a");
    expect(element.attrs["data-testid"]).toBe("b");
    expect(element.attrs["data-side"]).toBe("top");
    expect(element.children).toHaveLength(1);
  });

  // The limit of the seal: it holds a builder. A built element is plain data of effect/ui's, and
  // a copy of it with other attributes is an element no hook runs on. The README says so.
  it("does not hold a built element copied with other attributes", () => {
    const element = built(sealed());
    const copy = { ...element, attrs: { ...element.attrs, style: "box-shadow:none" } };

    expect(View.build(h.div.children(copy), []).children).toEqual([copy]);
  });
});

describe("Style.htmlClass and Style.bodyClass", () => {
  // A recipe for no part: `<body>` has no state a part writes.
  const page = Recipe.make(Part.make(Part.noFacts, {}), {
    base: Look.make({ color: "#000004" }),
    variants: { wide: Recipe.flag(Look.make({ gap: "2px" })) },
  });

  it("give a head entry with the recipe's classes", () => {
    const entry = Style.bodyClass(page, { wide: true });

    expect(entry._tag).toBe("BodyClass");
    expect(entry.tokens.join(" ")).toBe(
      attrsOf(Style.on(h, "div", page, { props: { wide: true } }))["class"],
    );
    expect(Style.htmlClass(card).tokens).toEqual(classOf(card).split(" "));
  });

  it("refuse a recipe with a dynamic prop: the head has no inline style", () => {
    const body = untyped(Style.bodyClass);

    expect(thrown(() => body(tab, { ...all, percent: 40 }))).toBe(
      'StyleError NotFinite {"prop":"percent"}',
    );
  });
});

describe("a StyleError in a view", () => {
  const name = classOf(card);

  // effect/ui keeps a view that threw out of the page and goes on: the render does not fail.
  // What is left of loudness is the render's `failures`, which name the reason.
  effectIt.effect(
    "is listed in the render's failures with its reason, and the page lacks the view",
    () =>
      Effect.gen(function* () {
        const page = yield* rendered((h) => given(h.div.class("x"), card));

        expect(page.html).not.toContain(name);
        expect(page.failures.map((failure) => Cause.pretty(failure.cause)).join("\n")).toContain(
          'StyleError: NotBare {"tag":"div"}',
        );
      }),
  );

  // The program the types take (test/types/hardened.ts): a part that holds the element it was
  // lent in another of the same tag. No class is drawn on the outer element.
  effectIt.effect("keeps a part's element around the lent one out of a server render", () =>
    Effect.gen(function* () {
      const page = yield* rendered((h) =>
        Style.on(h, "article", card, {
          part: (element) => h.article.attr("id", "outer").children(element),
        }),
      );

      expect(page.html).not.toContain("outer");
      expect(page.html).not.toContain(name);
      expect(page.failures.map((failure) => Cause.pretty(failure.cause)).join("\n")).toContain(
        'StyleError: NotBare {"tag":"article"}',
      );
    }),
  );

  effectIt.effect("and a view that draws as the types allow fails nothing", () =>
    Effect.gen(function* () {
      const page = yield* rendered((h) => Style.on(h, "div", card));

      expect(page.html).toContain(`class="${name}"`);
      expect(page.failures).toEqual([]);
    }),
  );
});
