// Runs in Chromium: the Accordion's items, their triggers' geometry beside a Button's, the
// hairlines between them, and the panel's transitions, which key on the status effect/ui/kit
// hands the view.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Faq, questions } from "../app/faq.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  media,
  ringOf,
  systemColor,
  transitions,
  htmlElement,
  heightOf,
  sized,
  weightOf,
} from "./page.ts";

const [shipping, returns, signing] = questions;

const trigger = (name: string) => htmlElement(page.getByRole("button", { name }));

const panelOf = (root: Element, text: string) =>
  [...root.querySelectorAll<HTMLElement>("[role=region]")].find(
    (panel) => panel.textContent === text,
  );

describe.each(["sm", "md", "lg"] as const)("at %s", (size) => {
  // A size's height at the page's density, and the cap it leaves around the line its label and
  // chevron share.
  const height = heightOf(size);
  const cap = (height - sized[size].line) / 2;

  it.live(
    "a trigger is a control's height, its chevron in the end cap, its panel under the label",
    () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* BrowserHost.mountEffect(Faq, { open: ["shipping"], gifts: false, size }, root);

        const button = trigger(shipping.title).getBoundingClientRect();
        const chevron = trigger(shipping.title).querySelector("svg")?.getBoundingClientRect();
        const label = document.createRange();
        label.selectNodeContents(trigger(shipping.title).firstChild ?? root);
        const text = document.createRange();
        text.selectNodeContents(
          panelOf(root, shipping.answer)?.querySelector("p")?.firstChild ?? root,
        );

        expect(button.height).toBe(height);
        expect([chevron?.width, chevron?.height]).toEqual([sized[size].line, sized[size].line]);
        expect(button.right - (chevron?.right ?? 0)).toBe(cap);
        expect((chevron?.top ?? 0) - button.top).toBe(cap);
        // The answer starts where the question does.
        expect(text.getBoundingClientRect().left).toBeCloseTo(
          label.getBoundingClientRect().left,
          0,
        );
        // It is secondary text: quiet by its weight, as a caption is, where the question is not.
        const answer = panelOf(root, shipping.answer)?.querySelector("p") ?? root;

        expect(getComputedStyle(answer).fontWeight).toBe(weightOf("quiet"));
        expect(getComputedStyle(trigger(shipping.title)).fontWeight).not.toBe(weightOf("quiet"));
      }),
  );
});

it.live("parts the items with hairlines, and draws none under the last", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Faq, { open: [], gifts: false }, root);

    const items = questions.map(({ title }) => trigger(title).parentElement?.parentElement);
    const [first, , last] = items.map((item) => getComputedStyle(item ?? root));

    expect(first?.borderBottomWidth).toBe("1px");
    expect(first?.borderBottomStyle).toBe("solid");
    // Forced colors keep it, in the system's color for a quiet line.
    expect(first?.borderBottomColor).toBe(
      media.forcedColors ? systemColor("GrayText") : colorOf("border"),
    );
    expect(first?.borderTopWidth).toBe("0px");
    expect(last?.borderBottomWidth).toBe("0px");
  }),
);

// time.fast on the way in and time.instant on the way out. Under reduced motion the height
// snaps and the panel still fades.
const entered = media.reducedMotion ? ["opacity 0.15s"] : ["height 0.15s", "opacity 0.15s"];

const left = media.reducedMotion ? ["opacity 0.1s"] : ["height 0.1s", "opacity 0.1s"];

it.live("opens a panel over its height and fades it in, and closes it faster", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Faq, { open: [], gifts: false }, root);
    yield* Effect.promise(() => page.elementLocator(trigger(returns.title)).click());
    yield* eventually(() => getComputedStyle(panelOf(root, returns.answer) ?? root).opacity, "1");

    const panel = panelOf(root, returns.answer);

    // An item's panel is a Collapsible's, whose height the accordion's own property names.
    yield* eventually(() => panel?.style.getPropertyValue("--collapsible-panel-height"), "auto");
    expect(drain()(panel)).toEqual(entered);
    expect(getComputedStyle(panel ?? root).transitionProperty).toBe("height, opacity");
    expect(panel?.getBoundingClientRect().height).toBeGreaterThan(20);

    yield* Effect.promise(() => page.elementLocator(trigger(returns.title)).click());
    yield* eventually(() => panelOf(root, returns.answer), undefined);

    // The fade always runs. The height's runs unless effect/ui/kit's two messages of a close,
    // the measured height and then the closed style two frames later, reach one render: a busy
    // machine then takes the height from `auto` to nothing, which no transition covers. So the
    // height's is held to its duration where it ran, and to being declared.
    const ran = drain()(panel);

    expect(ran).toContain(left.at(-1));
    expect(left).toEqual(expect.arrayContaining(ran));
  }),
);

it.live("turns the chevron over while its item is open", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Faq, { open: ["shipping"], gifts: false }, root);

    const chevron = (title: string) =>
      getComputedStyle(trigger(title).querySelector("span") ?? root).rotate;

    expect(chevron(shipping.title)).toBe("180deg");
    expect(chevron(returns.title)).toBe("none");
  }),
);

it.live("opens with Space from the keyboard, under the library's focus ring", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Faq, { open: [], gifts: false }, root);
    yield* focusByKeyboard(trigger(returns.title));

    expect(ringOf(trigger(returns.title))).toBe("outside");

    yield* Effect.promise(() => userEvent.keyboard(" "));
    yield* eventually(() => trigger(returns.title).getAttribute("aria-expanded"), "true");
    expect(panelOf(root, returns.answer)).toBeDefined();
  }),
);

it.live("dims a disabled item, which takes no press", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Faq, { open: [], gifts: false }, root);

    const disabled = trigger(signing.title);

    expect(getComputedStyle(disabled).opacity).toBe("0.5");
    disabled.click();
    expect(disabled.getAttribute("aria-expanded")).toBe("false");
    expect(panelOf(root, signing.answer)).toBeUndefined();
  }),
);

it.live("stands the items of a horizontal accordion side by side, each a share of the row", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(
      Faq,
      { open: ["returns"], gifts: false, orientation: "horizontal" },
      root,
    );

    const boxes = questions.map(({ title }) => trigger(title).getBoundingClientRect());
    const panel = panelOf(root, returns.answer)?.getBoundingClientRect();

    expect(new Set(boxes.map(({ top }) => top)).size).toBe(1);
    expect(new Set(boxes.map(({ width }) => Math.round(width))).size).toBe(1);
    expect(panel?.left).toBeCloseTo(boxes[1]?.left ?? 0, 0);
  }),
);

// Probe: an edit to one test of the library.
