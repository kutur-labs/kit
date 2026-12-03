// Switch on the server, with no browser: the track and its thumb, off and on.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { choice, control } from "../src/design/looks.ts";
import { Preferences } from "./app/preferences.ts";
import { elements, tokens, withAttribute, type Rendered } from "./html.ts";

type Props = typeof Preferences.props.Type;

const page = (props: Props = {}) =>
  Effect.map(HtmlServer.renderToHtml(Preferences, props), ({ html }) => elements(html));

const has = (element: Rendered, look: stylex.StyleXStyles) =>
  tokens(stylex.attrs(look)).every((token) => element.classes.includes(token));

const within = (all: ReadonlyArray<Rendered>, parent: Rendered) =>
  all.filter((element) => element.ancestors.includes(parent));

const track = (all: ReadonlyArray<Rendered>) => withAttribute(all, "id", "notify");

const thumb = (all: ReadonlyArray<Rendered>) => {
  const found = within(all, track(all)).find(({ tag }) => tag === "span");

  if (found === undefined) throw new Error("The switch draws no thumb.");

  return found;
};

describe("Switch", () => {
  it.effect("draws a round track with its thumb inside, and slides and fills it once on", () =>
    Effect.gen(function* () {
      const off = yield* page();
      const on = yield* page({ checked: true });

      expect(track(off).attributes.get("role")).toBe("switch");
      expect(has(track(off), choice.round)).toBe(true);
      expect(has(track(off), choice.on)).toBe(false);
      expect(has(track(on), choice.on)).toBe(true);
      expect(thumb(off).classes).not.toEqual([]);
      expect(thumb(on).classes).not.toEqual(thumb(off).classes);
    }),
  );

  it.effect("dims a disabled switch and marks a read-only one", () =>
    Effect.gen(function* () {
      expect(has(track(yield* page({ disabled: true })), control.disabled)).toBe(true);
      expect(has(track(yield* page({ readOnly: true })), choice.readOnly)).toBe(true);
      expect(has(track(yield* page()), control.disabled)).toBe(false);
    }),
  );
});
