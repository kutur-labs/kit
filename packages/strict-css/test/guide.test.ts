// The README's example, run: the page it draws on the server, and the stylesheet beside it.

import type { Html } from "effect/ui/html";

import { expect, it } from "@effect/vitest";
import { Effect } from "effect";

import { Button } from "./guide/button.ts";
import { wide } from "./guide/page.css.ts";
import { document } from "./guide/page.ts";
import { built, helper } from "./h.ts";
import { elements, withText } from "./html.ts";
import { thrown } from "./thrown.ts";

const page = Effect.map(document, (html) => {
  const [, css = "", body = ""] = /<style>(.*)<\/style>(.*)$/s.exec(html) ?? [];

  return { css, all: elements(body) };
});

it.effect("draws the page with a rule in its stylesheet for every class in its HTML", () =>
  Effect.gen(function* () {
    const { css, all } = yield* page;
    const classes = new Set(all.flatMap((element) => element.classes));

    expect(classes.size).toBeGreaterThan(15);
    expect([...classes].filter((name) => !css.includes(`.${name}`))).toEqual([]);
  }),
);

it.effect("puts the caller's look on the card that was given it, after the card's own", () =>
  Effect.gen(function* () {
    const { css, all } = yield* page;
    const cards = all.filter((element) => element.tag === "article");
    const [given, plain] = cards.map((element) => element.classes);

    expect(cards).toHaveLength(2);
    expect(css).toContain(`.${given?.at(-1)}{max-inline-size:30rem}`);
    expect(plain?.some((name) => css.includes(`.${name}{max-inline-size`))).toBe(false);
  }),
);

it.effect("marks the selected card and sets each bar by the number its card was given", () =>
  Effect.gen(function* () {
    const { all } = yield* page;
    const bars = all.filter((element) => element.attributes.has("style"));

    expect(all.filter((element) => element.attributes.has("data-selected"))).toHaveLength(1);
    expect(bars.map((element) => element.attributes.get("style")?.split(":")[1])).toEqual([
      "40%",
      "0%",
    ]);
    expect(withText(all, "Review it").tag).toBe("h3");
  }),
);

it.effect("draws the button with what its part writes, and seals it after the part", () =>
  Effect.gen(function* () {
    const h = yield* helper;
    const drawn = built(Button(h, { disabled: true, style: wide }));
    const { class: classes = "", ...written } = drawn.attrs;

    expect(written).toEqual({ type: "button", "data-disabled": "", disabled: "" });
    expect(classes.split(" ").at(-1)).toMatch(/^wx/);
    // The sealed button as code that takes any button sees it: a class written there throws.
    const widened: Html.Element<never, never, Html.Events, HTMLButtonElement, "button"> = Button(h);

    expect(thrown(() => built(widened.class("mine")))).toBe("StyleViolation Sealed");
  }),
);
