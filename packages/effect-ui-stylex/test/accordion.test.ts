// Accordion on the server, with no browser: the items, their headings, triggers and panels, as
// the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, disclosure, motion } from "../src/design/looks.ts";
import { Faq, questions } from "./app/faq.ts";
import { elements, tokens, withText, type Rendered } from "./html.ts";

type Props = typeof Faq.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Faq, props), ({ html }) => elements(html));

const [shipping, returns, signing] = questions;

// A trigger holds its label and, after it, the chevron's box.
const triggerOf = (all: ReadonlyArray<Rendered>, title: string) => withText(all, title);

const chevronOf = (all: ReadonlyArray<Rendered>, trigger: Rendered) =>
  all.find((element) => element.tag === "span" && element.ancestors[0] === trigger);

describe("Accordion", () => {
  it.effect("draws each item as a heading over a trigger, and the open one's panel", () =>
    Effect.gen(function* () {
      const all = yield* page({ open: ["shipping"], gifts: false });
      const trigger = triggerOf(all, shipping.title);
      const [header, item, root] = trigger.ancestors;
      const answer = withText(all, shipping.answer);
      const panel = answer.ancestors[0];

      expect(trigger.tag).toBe("button");
      expect(header?.tag).toBe("h3");
      expect(panel?.attributes.get("role")).toBe("region");
      expect(panel?.ancestors[0]).toBe(item);
      // A closed item draws no panel.
      expect(all.some(({ text }) => text === returns.answer)).toBe(false);

      // Every element the library draws has a look, the chevron's box included.
      for (const element of [root, item, header, trigger, chevronOf(all, trigger), panel]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }
    }),
  );

  it.effect("turns the chevron of an open item, and dims a disabled one", () =>
    Effect.gen(function* () {
      const all = yield* page({ open: ["shipping"], gifts: false });
      const open = chevronOf(all, triggerOf(all, shipping.title));
      const closed = chevronOf(all, triggerOf(all, returns.title));
      const turned = tokens(stylex.attrs(motion.turned));

      expect(open?.classes).toEqual(expect.arrayContaining([...turned]));
      expect(closed?.classes).not.toEqual(expect.arrayContaining([...turned]));
      expect(triggerOf(all, signing.title).attributes.has("disabled")).toBe(true);
      expect(triggerOf(all, signing.title).classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(control.disabled))]),
      );
    }),
  );

  it.effect("lays the items side by side when horizontal", () =>
    Effect.gen(function* () {
      const column = yield* page({ open: [], gifts: false });
      const row = yield* page({ open: [], gifts: false, orientation: "horizontal" });
      const rootOf = (all: ReadonlyArray<Rendered>) => triggerOf(all, shipping.title).ancestors[2];
      const itemOf = (all: ReadonlyArray<Rendered>) => triggerOf(all, shipping.title).ancestors[1];

      expect(rootOf(row)?.classes).not.toEqual(rootOf(column)?.classes);
      expect(itemOf(row)?.classes).not.toEqual(itemOf(column)?.classes);
    }),
  );

  it.effect("starts a panel that opens at its first frame, which the browser leaves", () =>
    Effect.gen(function* () {
      const all = yield* page({ open: ["returns"], gifts: false });
      const panel = withText(all, returns.answer).ancestors[0];

      // An item open on the first render shows at once, with no first frame.
      expect(panel?.attributes.has("data-starting-style")).toBe(false);
      expect(panel?.classes).not.toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(disclosure.leaving))]),
      );
    }),
  );
});
