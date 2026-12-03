// Checkbox and CheckboxGroup on the server, with no browser: the box, its indicator and its mark
// in each state, as the HTML an app's first paint has.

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

const box = (all: ReadonlyArray<Rendered>, id: string) => withAttribute(all, "id", id);

// The elements inside one, in document order.
const within = (all: ReadonlyArray<Rendered>, parent: Rendered) =>
  all.filter((element) => element.ancestors.includes(parent));

const markOf = (all: ReadonlyArray<Rendered>, id: string) =>
  within(all, box(all, id))
    .find((element) => element.tag === "path")
    ?.attributes.get("d");

describe("Checkbox", () => {
  it.effect("draws the box with its indicator and mark inside, each in a look", () =>
    Effect.gen(function* () {
      const all = yield* page();
      const terms = box(all, "terms");
      const [indicator] = within(all, terms).filter((element) => element.tag === "span");

      expect(terms.attributes.get("role")).toBe("checkbox");
      expect(has(terms, choice.mark)).toBe(true);
      expect(indicator?.classes).not.toEqual([]);
      expect(indicator?.attributes.get("aria-hidden")).toBe("true");
      // Named by the label beside it, in a row of the choice's look.
      expect(withAttribute(all, "for", "terms").text).toBe("I accept the terms");
      expect(has(terms.ancestors[0] ?? terms, choice.row)).toBe(true);
    }),
  );

  it.effect("fills a ticked box and shows its indicator, and a dash in a mixed one", () =>
    Effect.gen(function* () {
      const unticked = yield* page();
      const ticked = yield* page({ checked: true });

      const indicator = (all: ReadonlyArray<Rendered>) =>
        within(all, box(all, "terms")).find((element) => element.tag === "span");

      expect(has(box(unticked, "terms"), choice.on)).toBe(false);
      expect(has(box(ticked, "terms"), choice.on)).toBe(true);
      expect(indicator(ticked)?.classes).not.toEqual(indicator(unticked)?.classes);
      // The group's parent stands for some of the topics: mixed, filled, with another mark.
      expect(box(unticked, "everything").attributes.get("aria-checked")).toBe("mixed");
      expect(has(box(unticked, "everything"), choice.on)).toBe(true);
      expect(markOf(unticked, "everything")).not.toBe(markOf(unticked, "security"));
    }),
  );

  it.effect("dims a disabled box, marks a read-only one, and the group disables its own", () =>
    Effect.gen(function* () {
      const plain = yield* page();
      const disabled = yield* page({ disabled: true });
      const readOnly = yield* page({ readOnly: true });

      expect(has(box(plain, "terms"), control.disabled)).toBe(false);
      expect(has(box(disabled, "terms"), control.disabled)).toBe(true);
      expect(box(disabled, "terms").attributes.has("disabled")).toBe(true);
      expect(has(box(readOnly, "terms"), choice.readOnly)).toBe(true);
      expect(has(box(plain, "terms"), field.invalid)).toBe(false);
      // A disabled group dims each member: the root draws no look of the state.
      expect(has(box(disabled, "releases"), control.disabled)).toBe(true);
      expect(withAttribute(disabled, "role", "group").classes).toEqual(
        withAttribute(plain, "role", "group").classes,
      );
    }),
  );
});
