// Runs in Chromium, Firefox and WebKit: what the stylesheet draws, as the browser computes it.
// The text of the rules is test/sheet.test.ts's; these are the claims only a browser can hold:
// that a nested layer ranks a group below its longhands, that a later step wins at one
// specificity, that a theme reaches a default that reads the themed token, and that the seal
// lets effect/ui/kit place a popup inline.

import { it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { BrowserHost, Html } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import * as Cond from "../../src/Cond.ts";
import * as Css from "../../src/Css.ts";
import * as Look from "../../src/Look.ts";
import * as Part from "../../src/Part.ts";
import * as Sheet from "../../src/Sheet.ts";
import * as Style from "../../src/Style.ts";
import * as Token from "../../src/Token.ts";
import { Share } from "../fixtures/share.ts";

const row = Cond.mark("drawTestRow");

const ink = Token.vars("drawTestInk", { fg: "#102030" });

const looks = {
  group: Look.make({ paddingInline: "32px" }),
  longhand: Look.make({ paddingInlineStart: "16px" }),
  // Hover is written before the state, so the state wins where both apply.
  stepped: Look.make({
    color: ["#000001", Cond.hover("#000002"), Cond.state("on")("#000003")],
    display: "block",
  }),
  cell: Look.make({ opacity: [0.5, row.within(Cond.hover)(1)] }),
  quoted: Look.pseudo("::before", { content: Css.str('a "quoted" }'), color: ink.fg }),
  appearing: Look.make({
    animationName: Look.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }),
    animationDuration: "10s",
  }),
};

// An element of the page's own that says when it is on: a look that reads the state needs a part
// that has it.
const toggled = Part.deny(Part.facts({ states: { on: true } }), []);

const Samples = Html.component({
  name: "Samples",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.children(
      h.div.pipe(Style.on(looks.group, looks.longhand)).attr("data-sample", "longhand-last"),
      h.div.pipe(Style.on(looks.longhand, looks.group)).attr("data-sample", "group-last"),
      h.div
        .attr("data-on", "")
        .pipe(Style.part(toggled, [looks.stepped]))
        .attr("data-sample", "stepped")
        .children("stepped"),
      h.div
        .pipe(Style.on(row.look))
        .attr("data-sample", "row")
        .children(h.span.pipe(Style.on(looks.cell)).attr("data-sample", "cell").children("cell")),
      h.div.pipe(Style.on(looks.quoted)).attr("data-sample", "quoted"),
      h.div.pipe(Style.on(looks.appearing)).attr("data-sample", "appearing"),
    ),
});

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

// The page's elements by the name each fixture gives them.
const samples = Effect.gen(function* () {
  const root = yield* container;

  yield* BrowserHost.mountEffect(Samples, {}, root);

  return (name: string) => {
    const found = root.querySelector<HTMLElement>(`[data-sample="${name}"]`);

    if (found === null) throw new Error(`The page draws no ${name} sample.`);

    return found;
  };
});

const shared = (open: boolean) =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(Share, { open, percent: 40 }, root);

    return root;
  });

const within = (root: Element, selector: string) => {
  const found = root.querySelector<HTMLElement>(selector);

  if (found === null) throw new Error(`The page draws nothing that matches ${selector}.`);

  return found;
};

it.live("keeps one <style> in the document that holds the stylesheet of the looks made", () =>
  Effect.gen(function* () {
    yield* samples;

    const styles = document.querySelectorAll("style[data-strict-css]");

    expect(styles).toHaveLength(1);
    expect(styles[0]?.textContent).toBe(Sheet.css());
  }),
);

it.live("draws a longhand over its group, and a group set later in place of the longhand", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const longhandLast = getComputedStyle(sample("longhand-last"));
    const groupLast = getComputedStyle(sample("group-last"));

    expect([longhandLast.paddingInlineStart, longhandLast.paddingInlineEnd]).toEqual([
      "16px",
      "32px",
    ]);
    expect([groupLast.paddingInlineStart, groupLast.paddingInlineEnd]).toEqual(["32px", "32px"]);
  }),
);

it.live("draws the later step of a cascade where two apply", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const stepped = sample("stepped");

    expect(getComputedStyle(stepped).color).toBe("rgb(0, 0, 3)");

    stepped.removeAttribute("data-on");

    expect(getComputedStyle(stepped).color).toBe("rgb(0, 0, 1)");

    yield* Effect.promise(() => userEvent.hover(page.elementLocator(stepped)));

    expect(getComputedStyle(stepped).color).toBe("rgb(0, 0, 2)");

    stepped.setAttribute("data-on", "");

    expect(getComputedStyle(stepped).color).toBe("rgb(0, 0, 3)");
  }),
);

it.live("draws a step under a condition of a marked element around it", () =>
  Effect.gen(function* () {
    const sample = yield* samples;

    expect(getComputedStyle(sample("cell")).opacity).toBe("0.5");

    yield* Effect.promise(() => userEvent.hover(page.elementLocator(sample("row"))));

    expect(getComputedStyle(sample("cell")).opacity).toBe("1");
  }),
);

it.live("draws a pseudo-element with an escaped string and a token's color", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const before = getComputedStyle(sample("quoted"), "::before");

    expect(before.content).toBe(String.raw`"a \"quoted\" }"`);
    expect(before.color).toBe("rgb(16, 32, 48)");
  }),
);

it.live("plays keyframes by the name the look reads them by", () =>
  Effect.gen(function* () {
    const sample = yield* samples;
    const [animation] = sample("appearing").getAnimations();

    expect(getComputedStyle(sample("appearing")).animationName).toMatch(/^k[\da-z]{6}$/);
    expect(animation?.playState).toBe("running");
  }),
);

it.live("draws a part's state as kit marks it, and a default under the page's conditions", () =>
  Effect.gen(function* () {
    const root = yield* shared(false);
    const publish = getComputedStyle(within(root, "button[data-disabled]"));
    const share = getComputedStyle(within(root, "#share"));

    expect(publish.opacity).toBe("0.5");
    expect(publish.cursor).toBe("not-allowed");
    expect(share.opacity).toBe("1");
    // 2.25rem times the density of 0.875, both tokens.
    expect(share.minBlockSize).toBe("31.5px");
    // The duration is 120ms times a token that is 0 where the user asked for less motion.
    expect(share.transitionDuration).toBe(
      matchMedia("(prefers-reduced-motion: reduce)").matches ? "0s" : "0.12s",
    );
  }),
);

it.live("re-reads a default that reads a token where a region themes that token", () =>
  Effect.gen(function* () {
    const root = yield* shared(false);
    const accent = getComputedStyle(within(root, "button[data-disabled]")).backgroundColor;
    const branded = getComputedStyle(within(root, "section > button")).backgroundColor;

    // Both buttons are toned `accent`: the tone reads the palette's accent, which the section
    // themes.
    expect(accent).toBe("rgb(0, 104, 214)");
    expect(branded).toBe("rgb(124, 58, 237)");
  }),
);

it.live("sizes a bar by the number the view set", () =>
  Effect.gen(function* () {
    const root = yield* shared(false);
    const bar = within(root, "[data-bar]");

    expect(bar.getBoundingClientRect().width).toBeCloseTo(
      (bar.parentElement?.getBoundingClientRect().width ?? 0) * 0.4,
      1,
    );
  }),
);

it.live("lets effect/ui/kit place a drawn popup inline, beside its looks", () =>
  Effect.gen(function* () {
    const root = yield* shared(false);

    yield* Effect.promise(() => page.elementLocator(within(root, "#share")).click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("heading", { name: "Share the draft" })).toBeVisible(),
    );

    const positioner = getComputedStyle(within(root, "[id$=-positioner]"));
    const trigger = getComputedStyle(within(root, "#share"));

    // Position is kit's, written inline after the seal's check; the stacking is the look's.
    expect(positioner.position).toBe("absolute");
    expect(positioner.zIndex).toBe("50");
    expect(positioner.maxInlineSize).toBe("320px");
    // The trigger reads the state kit marks it with while its popup is open.
    expect(within(root, "#share").hasAttribute("data-popup-open")).toBe(true);
    expect(trigger.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
  }),
);
