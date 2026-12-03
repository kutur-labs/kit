// Collapsible on the server, with no browser: the trigger and the panel, open, closed and kept in
// the page for find-in-page.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { control, motion } from "../src/design/looks.ts";
import { Faq, gifts } from "./app/faq.ts";
import { elements, tokens, withText, type Rendered } from "./html.ts";

type Props = typeof Faq.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Faq, props), ({ html }) => elements(html));

const triggerOf = (all: ReadonlyArray<Rendered>) => withText(all, gifts.title);

const chevronOf = (all: ReadonlyArray<Rendered>) =>
  all.find((element) => element.tag === "span" && element.ancestors[0] === triggerOf(all));

describe("Collapsible", () => {
  it.effect("draws the trigger and, while open, the panel under it in the root", () =>
    Effect.gen(function* () {
      const all = yield* page({ open: [], gifts: true });
      const trigger = triggerOf(all);
      const panel = withText(all, gifts.answer).ancestors[0];
      const root = trigger.ancestors[0];

      expect(trigger.attributes.get("aria-expanded")).toBe("true");
      expect(trigger.attributes.get("aria-controls")).toBe(panel?.attributes.get("id"));
      expect(panel?.ancestors[0]).toBe(root);

      for (const element of [root, trigger, chevronOf(all), panel]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }

      expect(chevronOf(all)?.classes).toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(motion.turned))]),
      );
    }),
  );

  it.effect("draws no panel while closed, and the chevron unturned", () =>
    Effect.gen(function* () {
      const all = yield* page({ open: [], gifts: false });

      expect(all.some(({ text }) => text === gifts.answer)).toBe(false);
      expect(triggerOf(all).attributes.get("aria-expanded")).toBe("false");
      expect(chevronOf(all)?.classes).not.toEqual(
        expect.arrayContaining([...tokens(stylex.attrs(motion.turned))]),
      );
    }),
  );

  it.effect("keeps a findable panel in the page closed, at its first frame's look", () =>
    Effect.gen(function* () {
      const all = yield* page({ open: [], gifts: false, findable: true });
      const panel = withText(all, gifts.answer).ancestors[0];

      expect(panel?.attributes.get("hidden")).toBe("until-found");
      // The look that closes it keys on this attribute, which find-in-page removes.
      expect(panel?.attributes.has("data-starting-style")).toBe(true);
    }),
  );

  it.effect("dims a disabled trigger", () =>
    Effect.gen(function* () {
      const enabled = triggerOf(yield* page({ open: [], gifts: false }));
      const disabled = triggerOf(yield* page({ open: [], gifts: false, disabled: true }));
      const dimmed = tokens(stylex.attrs(control.disabled));

      expect(disabled.attributes.has("disabled")).toBe(true);
      expect(disabled.classes).toEqual(expect.arrayContaining([...dimmed]));
      expect(enabled.classes).not.toEqual(expect.arrayContaining([...dimmed]));
    }),
  );
});
