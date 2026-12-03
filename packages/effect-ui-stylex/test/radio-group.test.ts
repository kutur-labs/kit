// RadioGroup on the server, with no browser: the rings, the dot of the picked one and the
// group's states, as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { choice, control, field } from "../src/design/looks.ts";
import { Preferences } from "./app/preferences.ts";
import { elements, tokens, withAttribute, type Rendered } from "./html.ts";

type Props = typeof Preferences.props.Type;

const page = (props: Props = {}) =>
  Effect.map(HtmlServer.renderToHtml(Preferences, props), ({ html }) => elements(html));

const has = (element: Rendered, look: stylex.StyleXStyles) =>
  tokens(stylex.attrs(look)).every((token) => element.classes.includes(token));

const within = (all: ReadonlyArray<Rendered>, parent: Rendered) =>
  all.filter((element) => element.ancestors.includes(parent));

const radio = (all: ReadonlyArray<Rendered>, value: string) =>
  withAttribute(all, "id", `plan-${value}`);

describe("RadioGroup", () => {
  it.effect("draws a ring for each radio, the picked one filled around its dot", () =>
    Effect.gen(function* () {
      const all = yield* page();

      expect(withAttribute(all, "role", "radiogroup").classes).not.toEqual([]);
      expect(has(radio(all, "pro"), choice.round)).toBe(true);
      expect(has(radio(all, "free"), choice.on)).toBe(true);
      expect(has(radio(all, "pro"), choice.on)).toBe(false);

      // The dot is drawn in the picked radio alone, in a look.
      const dots = (value: string) =>
        within(all, radio(all, value)).filter(({ tag }) => tag === "span");

      expect(dots("free")).toHaveLength(1);
      expect(dots("free")[0]?.classes).not.toEqual([]);
      expect(dots("pro")).toHaveLength(0);
    }),
  );

  it.effect("marks an invalid group on every ring, and dims a disabled one", () =>
    Effect.gen(function* () {
      const plain = yield* page();
      const invalid = yield* page({ invalid: true });
      const disabled = yield* page({ disabled: true });
      const readOnly = yield* page({ readOnly: true });

      expect(has(radio(plain, "team"), field.invalid)).toBe(false);
      expect(has(radio(invalid, "team"), field.invalid)).toBe(true);
      // Invalid as it starts: none is picked, so no ring is filled.
      expect(has(radio(invalid, "free"), choice.on)).toBe(false);
      expect(has(radio(disabled, "pro"), control.disabled)).toBe(true);
      expect(has(radio(readOnly, "pro"), choice.readOnly)).toBe(true);
    }),
  );
});
