// `Drawing.make`: all of a recipe and its props that reaches an element, for any renderer.
// The proof that it is all a binding needs is a second binding, test/guide/text.ts, which
// draws HTML text and imports nothing of effect/ui: the guide's button is drawn with both, and
// the two write the same element and refuse the same programs.
import { it as effectIt } from "@effect/vitest";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";

import * as Drawing from "../src/Drawing.ts";
import * as Render from "../src/effect-ui/Render.ts";
import * as Style from "../src/effect-ui/Style.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import * as Token from "../src/Token.ts";
import { button } from "./guide/button.css.ts";
import { Button, type ButtonOptions } from "./guide/button.ts";
import { red } from "./guide/danger.css.ts";
import * as Text from "./guide/text.ts";
import { rendered } from "./h.ts";
import { thrown } from "./thrown.ts";
import { classOf, untyped } from "./untyped.ts";

// The guide's Button, for the binding that draws text. What effect/ui/kit's Button writes to
// its element is written here by hand: this renderer has no kit.
const TextButton = (
  options: Pick<ButtonOptions<never>, "variant" | "tone" | "wide" | "style"> & {
    readonly disabled?: boolean;
    readonly attributes?: Text.Attributes;
  } = {},
): string =>
  Text.draw("button", button, {
    props: { variant: options.variant, tone: options.tone, wide: options.wide },
    override: options.style,
    attributes: options.attributes,
    part:
      options.disabled === true
        ? { type: "button", "data-disabled": "", disabled: "" }
        : { type: "button" },
    children: "Save",
  });

// The same button drawn by effect/ui: the text of its element, in a page's server render.
const uiButton = (options: ButtonOptions<never>, id?: string) =>
  Effect.map(
    rendered((h) => {
      const drawn = Button(h, options).children("Save");

      return id === undefined ? drawn : drawn.attr("id", id);
    }),
    (page) => ({ failures: page.failures, html: /<button.*<\/button>/.exec(page.html)?.[0] }),
  );

describe("the guide's button, drawn by two bindings", () => {
  effectIt.effect.each([
    { name: "its defaults", options: {} },
    // The compound of the two variants is a row neither variant has alone.
    { name: "a compound of two variants", options: { variant: "ghost", wide: true } },
    { name: "an optional variant", options: { tone: "accent" } },
    { name: "a caller's override", options: { variant: "ghost", style: red } },
  ] as const)("is the same element with $name", ({ options }) =>
    Effect.gen(function* () {
      const ui = yield* uiButton(options);

      expect(ui.failures).toEqual([]);
      expect(TextButton(options)).toBe(ui.html);
    }),
  );

  effectIt.effect("is the same element with its part's state and a caller's attribute", () =>
    Effect.gen(function* () {
      const ui = yield* uiButton({ props: { disabled: true } }, "save");

      expect(ui.failures).toEqual([]);
      expect(ui.html).toContain(" data-disabled");
      expect(TextButton({ disabled: true, attributes: { id: "save" } })).toBe(ui.html);
    }),
  );

  effectIt.effect("is refused by both for a prop that is no case of its variant", () =>
    Effect.gen(function* () {
      const ui = yield* Effect.flip(
        rendered((h) => untyped(Button)(h, { variant: "loud" })).pipe(Render.strict),
      );

      const text = thrown(() => untyped(TextButton)({ variant: "loud" }));

      expect(text).toMatch(/^StyleError UnknownCase .*"props":\{"variant":"loud"\}\}$/);
      expect(`${ui._tag} ${ui.message}`).toBe(text);
    }),
  );

  effectIt.effect("is refused by both where a caller writes a state of its part", () =>
    Effect.gen(function* () {
      const ui = yield* Effect.flip(
        rendered((h) => {
          const drawn = Button(h, {});

          return untyped(drawn.attr.bind(drawn))("data-disabled", "");
        }).pipe(Render.strict),
      );

      expect(ui.reason._tag).toBe("Resealed");
      expect(thrown(() => TextButton({ attributes: { "data-disabled": "" } }))).toBe(
        'StyleError Resealed {"tag":"button"}',
      );
      // An attribute that is no state of the part is the caller's to write.
      expect(TextButton({ attributes: { "data-testid": "save" } })).toContain(
        ' data-testid="save"',
      );
    }),
  );
});

describe("Drawing.make", () => {
  const share = Token.dynamic("drawingTestShare", { unit: "%", initial: 0 });

  const turn = Token.dynamic("drawingTestTurn", { unit: "deg", initial: 0 });

  const facts = Part.facts({ states: { selected: true }, writes: ["insetInlineStart"] });

  const thumb = Recipe.make(Part.make(facts, {}), {
    base: Look.make({ color: "#000021" }),
    variants: { large: Recipe.flag(Look.make({ gap: "3px" })) },
    dynamic: { share, turn },
  });

  it("gives the declarations of the dynamic props, in the order the recipe lists them", () => {
    const [classes, style] = Drawing.make(thumb, { props: { large: true, share: 40, turn: -90 } });

    expect(classes.split(" ")).toHaveLength(2);
    expect(style).toMatch(/^--\w+:40%;--\w+:-90deg$/);
  });

  it("gives the expressions of the part's contract: its states and its inline writes", () => {
    const [, , states, writes] = Drawing.make(thumb, {
      props: { large: undefined, share: 0, turn: 0 },
    });

    expect(Drawing.matches(states, "data-selected")).toBeTruthy();
    expect(Drawing.matches(states, "DATA-SELECTED")).toBeTruthy();
    expect(Drawing.matches(states, "data-open")).toBeFalsy();
    expect(Drawing.matches(writes, "inset-inline-start:4px")).toBeTruthy();
    expect(Drawing.matches(writes, "inset-inline-start:4px;box-shadow:none")).toBeFalsy();
  });

  it("matches the part's share of an inline style as the style attribute spells it", () => {
    const [, , , writes] = Drawing.make(thumb, { props: { large: undefined, share: 0, turn: 0 } });
    const taken = (text: string) => Boolean(Drawing.matches(writes, text));

    // The longhand's own name, its physical ones and the shorthand that sets it.
    expect(["inset-inline-start:4px", "left:4px", "right:4px", "inset:0"].map(taken)).toEqual([
      true,
      true,
      true,
      true,
    ]);
    // Declarations end at a semicolon or at the end; space comes before a name and at the end.
    expect(taken("left:4px;")).toBe(true);
    expect(taken("left:4px; inset: 0 ; ")).toBe(true);
    // A name is in lower case with its colon after it, and a side the part does not write and
    // a value that is a second declaration are refused.
    expect(["Left:4px", "left :4px", "top:4px", "left:4px;color:red", "left"].map(taken)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it("gives the declarations as a record, the same as the text, with one function for both", () => {
    const props = { large: true, share: 40, turn: -90 } as const;
    const [, style] = Drawing.make(thumb, { props });
    const inline = Drawing.declarations(thumb, { props });

    expect(Object.values(inline)).toEqual(["40%", "-90deg"]);
    expect(
      Object.entries(inline)
        .map(([property, value]) => `${property}:${value}`)
        .join(";"),
    ).toBe(style);
    expect(Drawing.declarations(Look.make({ display: "grid" }))).toEqual({});
    expect(
      Drawing.declarations(button, {
        props: { variant: "ghost", tone: undefined, wide: undefined },
      }),
    ).toEqual({});

    const declarations = untyped(Drawing.declarations);

    expect(thrown(() => declarations("a0 b1"))).toBe('StyleError Uncompiled {"given":"a0 b1"}');
    expect(thrown(() => declarations(thumb, { props: { ...props, share: "40" } }))).toBe(
      'StyleError NotFinite {"prop":"share"}',
    );
  });

  it("is forwarded by a binding's one function, with options and with none", () => {
    const card = Look.make({ display: "grid" });

    expect(Text.draw("div", card)).toBe(`<div class="${classOf(card)}"></div>`);
    // The guide's button has a default for every variant.
    expect(Text.draw("button", button)).toBe(
      Text.draw("button", button, {
        props: { variant: undefined, tone: undefined, wide: undefined },
      }),
    );
  });

  it("gives a look its classes, and no declaration, state or inline write", () => {
    const card = Look.make({ display: "grid" });

    expect(Drawing.make(card)).toEqual([classOf(card), "", undefined, undefined]);
  });

  it("matches by the expression itself, whatever a view wrote to it", () => {
    const [, , states] = Drawing.make(thumb, { props: { large: undefined, share: 0, turn: 0 } });

    if (states === undefined) throw new Error("The part has a state.");

    states.exec = () => null;
    states.test = () => false;

    expect(Drawing.matches(states, "data-selected")).toBeTruthy();
  });

  it("refuses what is no look or recipe and a number that is not finite", () => {
    const make = untyped(Drawing.make);
    const all = { large: undefined, share: 0, turn: 0 };

    expect(thrown(() => make("a0 b1"))).toBe('StyleError Uncompiled {"given":"a0 b1"}');
    // A list of a look's and a recipe's shape, with no cast: TypeScript reads an array of looks
    // as an array of a wider type, and a list pushed into that is read back as a look.
    const card = Look.make({ display: "grid" });
    const looks: Array<typeof card> = [card];
    const wider: Array<typeof card | ReadonlyArray<string>> = looks;

    wider.push(["mine"], Object.freeze(["mine"]));

    expect(looks.map((look) => thrown(() => Drawing.make(look)))).toEqual([
      "nothing",
      'StyleError Uncompiled {"given":["mine"]}',
      'StyleError Uncompiled {"given":["mine"]}',
    ]);
    expect(thrown(() => make([classOf(card)]))).toBe(
      `StyleError Uncompiled {"given":["${classOf(card)}"]}`,
    );
    expect(thrown(() => make(thumb, { props: { ...all, turn: Number.NaN } }))).toBe(
      'StyleError NotFinite {"prop":"turn"}',
    );
  });
});

effectIt.effect("draws no class attribute for a recipe that draws nothing, in either binding", () =>
  Effect.gen(function* () {
    const bare = Recipe.make(Part.make(Part.noFacts, {}), { base: Look.empty });
    const page = yield* rendered((h) => Style.on(h, "div", bare));

    expect(Text.draw("div", bare, {})).toBe("<div></div>");
    expect(page.html).toContain("<main><div></div></main>");
  }),
);
