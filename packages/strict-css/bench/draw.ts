// Times one element as a view draws it, on effect/ui's own builder, built as a render builds
// it: `pnpm bench`, or `node bench/draw.ts` from this package. It prints nanoseconds an
// element, the best of several rounds, since a round measures the machine too. Nothing is
// asserted: a timing is the machine's as much as the code's. The README's numbers are this
// script's, and the sizes of a built app are held by apps/effect-ui-gallery/test/built.
//
// The style modules run as they are, with no build: `Recipe.make` and `Look.make` give the
// values a build writes as literals, so `Style.on` does the same work either way.
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import { Console, Effect, Schema } from "effect";
import { Html, HtmlServer } from "effect/ui/html";
import * as UiButton from "effect/ui/kit/Button";
import * as View from "effect/ui/View";

import * as Style from "../src/effect-ui/Style.ts";
import * as Look from "../src/Look.ts";
import * as Part from "../src/Part.ts";
import * as Recipe from "../src/Recipe.ts";
import { button } from "../test/app/components/button.css.ts";
import { Button } from "../test/app/components/button.ts";
import { free, ringed } from "../test/app/looks.css.ts";

const look = Look.make({ display: "grid", color: "#000021" });

// A recipe of its base alone: what takes a caller's override.
const card = Recipe.make(free, { base: look });

const dim = Part.override(free, Look.make({ opacity: 0.5 }));

const wide = Part.override(ringed, Look.make({ inlineSize: "100%" }));

type H = Html.H<never>;

type Built = View.Element<never, never>;

const rounds = 9;

// Nanoseconds a call: the best round, after one that warms the code.
const timed = (each: number, run: (index: number) => Built): number => {
  let best = Number.POSITIVE_INFINITY;

  for (let round = 0; round <= rounds; round++) {
    const start = performance.now();

    for (let index = 0; index < each; index++) run(index);

    if (round > 0) best = Math.min(best, ((performance.now() - start) / each) * 1e6);
  }

  return best;
};

const props = (disabled: boolean) =>
  ({
    variant: "solid",
    tone: "accent",
    size: undefined,
    icon: undefined,
    active: undefined,
    disabled,
  }) as const;

const cases = (
  h: H,
  classes: string,
): ReadonlyArray<readonly [name: string, run: (index: number) => Built]> => [
  ["an element with a class and no look", () => View.build(h.div.class(classes), [])],
  ["an element drawn with a look", () => View.build(Style.on(h, "div", look), [])],
  [
    "an element drawn with a recipe of no variant and a caller's override",
    () => View.build(Style.on(h, "div", card, { override: dim }), []),
  ],
  [
    // Every other one is disabled, as a page of buttons has both.
    "a button drawn with a recipe of six variants and an override",
    (index) =>
      View.build(
        Style.on(h, "button", button, { props: props(index % 2 === 0), override: wide }),
        [],
      ),
  ],
  [
    "Button of effect/ui/kit alone, with a class",
    (index) =>
      View.build(UiButton.Button(h, { props: { disabled: index % 2 === 0 } }).class(classes), []),
  ],
  [
    "the same button with Button of effect/ui/kit as its part",
    (index) =>
      View.build(
        Button(h, {
          variant: "solid",
          tone: "accent",
          style: wide,
          props: { disabled: index % 2 === 0 },
        }),
        [],
      ),
  ],
  [
    "an element drawn with a look and placed with wrap",
    () => View.build(Style.on(h, "div", look, { wrap: (drawn) => h.section.children(drawn) }), []),
  ],
];

// The helper a view is given, taken from a rendered page: effect/ui has no other way to one.
const helper = Effect.gen(function* () {
  const held: Array<H> = [];

  yield* HtmlServer.renderToHtml(
    Html.component({ name: "Bench", model: Schema.Struct({}), message: Schema.Never }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) => {
        held.push(h);

        return h.div;
      },
    }),
    {},
  );

  const [h] = held;

  return h === undefined ? yield* Effect.die("The page's view did not run.") : h;
});

// A page of drawn elements, rendered to HTML as a server renders a view.
const Page = Html.component({
  name: "Page",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.children(
      Array.from({ length: 216 }, (_, index) =>
        Style.on(h, "div", look).attr("id", `a${index}`).children("text"),
      ),
    ),
});

const pages = 300;

// One round: nanoseconds a page.
const round = Effect.gen(function* () {
  const start = performance.now();

  yield* Effect.forEach(Array.from({ length: pages }), () => HtmlServer.renderToHtml(Page, {}), {
    discard: true,
  });

  return ((performance.now() - start) / pages) * 1e6;
});

const rendered = Effect.gen(function* () {
  yield* round;

  const each = yield* Effect.all(Array.from({ length: rounds }, () => round));

  return Math.min(...each);
});

const line = (name: string, nanoseconds: number): string =>
  nanoseconds < 10_000
    ? `${nanoseconds.toFixed(0).padStart(7)} ns  ${name}`
    : `${(nanoseconds / 1e6).toFixed(3).padStart(7)} ms  ${name}`;

const program = Effect.gen(function* () {
  const h = yield* helper;
  const classes = String(View.build(Style.on(h, "div", look), []).attrs["class"]);
  const all = cases(h, classes);

  // Twice over, interleaved: the second reading of each is the one kept, with every case warm.
  all.map(([, run]) => timed(60_000, run));

  yield* Effect.forEach(all, ([name, run]) => Console.log(line(name, timed(60_000, run))));
  yield* Console.log(line("a page of 216 drawn elements, rendered to HTML", yield* rendered));
});

NodeRuntime.runMain(program);
