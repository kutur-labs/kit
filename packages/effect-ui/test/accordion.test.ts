// Accordion on the server, with no browser: the items, their headings, triggers and panels, as
// the HTML an app's first paint has.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  Accordion,
  AccordionItem,
  AccordionItemHeader,
  AccordionItemIcon,
  AccordionItemPanel,
  AccordionItemRoot,
  AccordionItemTrigger,
  AccordionRoot,
  type HeadingLevel,
} from "../src/components/accordion.ts";
import { done, drawn, type Message } from "./draw.ts";
import { properties, rules, valueOf, withText, type Rendered } from "./html.ts";

const questions = [
  { value: "shipping", title: "When does it ship?", answer: "Within two working days." },
  { value: "returns", title: "Can I return it?", answer: "Within thirty days, unworn." },
  { value: "signing", title: "Is it signed?", answer: "By the maker.", disabled: true },
] as const;

const [shipping, returns, signing] = questions;

const faq = (
  open: ReadonlyArray<string>,
  options: {
    readonly orientation?: "vertical" | "horizontal";
    readonly level?: HeadingLevel;
  } = {},
) =>
  drawn((h: Html.H<Message>) =>
    Accordion(h, {
      props: { value: open, orientation: options.orientation },
      onEmit: { Toggled: done },
      view: (accordion) =>
        AccordionRoot(h, accordion).children(
          questions.map((question, index) =>
            AccordionItem(h, {
              key: question.value,
              props: { value: question.value, index, disabled: "disabled" in question },
              view: (item) =>
                AccordionItemRoot(h, item).children(
                  AccordionItemHeader(h, item, { level: options.level }).children(
                    AccordionItemTrigger(h, item).children(
                      question.title,
                      AccordionItemIcon(h, item),
                    ),
                  ),
                  AccordionItemPanel(h, item)?.children(h.p.children(question.answer)),
                ),
            }),
          ),
        ),
    }),
  );

const chevronOf = (all: ReadonlyArray<Rendered>, trigger: Rendered) => {
  const chevron = all.find((element) => element.tag === "span" && element.ancestors[0] === trigger);

  if (chevron === undefined) throw new Error("The trigger holds no chevron.");

  return chevron;
};

// A trigger's header, its item and the accordion's root, from the inside out.
const around = (all: ReadonlyArray<Rendered>, title: string) => {
  const [header, item, root] = withText(all, title).ancestors;

  if (header === undefined || item === undefined || root === undefined) {
    throw new Error(`"${title}" is in no item.`);
  }

  return { header, item, root };
};

describe("Accordion", () => {
  it.effect("draws each item as a heading over a trigger, and the open one's panel", () =>
    Effect.gen(function* () {
      const all = yield* faq(["shipping"]);
      const trigger = withText(all, shipping.title);
      const { header, item } = around(all, shipping.title);
      const [panel] = withText(all, shipping.answer).ancestors;

      expect(trigger.tag).toBe("button");
      expect(header.tag).toBe("h3");
      // A heading's own margins and size would part the items.
      expect(valueOf(header, "font-size")).toBe("inherit");
      expect(panel?.attributes.get("role")).toBe("region");
      expect(panel?.ancestors[0]).toBe(item);
      expect(panel?.attributes.get("aria-labelledby")).toBe(trigger.attributes.get("id"));
      // A closed item draws no panel.
      expect(all.some(({ text }) => text === returns.answer)).toBe(false);
    }),
  );

  it.effect("sizes a panel by the height effect/ui/kit names for an accordion", () =>
    Effect.gen(function* () {
      const [panel] = withText(yield* faq(["returns"]), returns.answer).ancestors;

      if (panel === undefined) throw new Error("The answer is in no panel.");

      expect(valueOf(panel, "block-size")).toBe("var(--accordion-panel-height)");
      expect(panel.attributes.get("style")).toContain("--accordion-panel-height:");
      // An item open on the first render shows at once, with no first frame.
      expect(panel.attributes.has("data-starting-style")).toBe(false);
      expect(rules(panel).some(({ when }) => when.includes("[data-starting-style]"))).toBe(true);
    }),
  );

  it.effect("turns the chevron of an open item, and dims a disabled one", () =>
    Effect.gen(function* () {
      const all = yield* faq(["shipping"]);

      expect(valueOf(chevronOf(all, withText(all, shipping.title)), "rotate")).toBe("180deg");
      expect(properties(chevronOf(all, withText(all, returns.title)))).not.toContain("rotate");
      expect(withText(all, signing.title).attributes.has("disabled")).toBe(true);
      expect(valueOf(withText(all, signing.title), "opacity")).toBe(".5");
      expect(properties(withText(all, returns.title))).not.toContain("opacity");
    }),
  );

  it.effect("parts the items of a column with a hairline, but the last", () =>
    Effect.gen(function* () {
      const { item } = around(yield* faq([]), shipping.title);
      const last = rules(item).filter(({ when }) => when.includes(":last-child"));

      expect(valueOf(item, "border-block-end-width")).toBe("1px");
      expect(last.flatMap(({ declares }) => declares)).toEqual(["border-block-end-width:0"]);
    }),
  );

  it.effect("lays the items side by side when horizontal, with no hairline", () =>
    Effect.gen(function* () {
      const column = around(yield* faq([]), shipping.title);
      const row = around(yield* faq([], { orientation: "horizontal" }), shipping.title);

      expect(valueOf(column.root, "display")).toBe("grid");
      expect(valueOf(row.root, "display")).toBe("flex");
      expect(valueOf(row.item, "flex-grow")).toBe("1");
      expect(valueOf(row.item, "border-block-end-width")).toBe("0");
      expect(rules(row.item).some(({ when }) => when.includes(":last-child"))).toBe(false);
    }),
  );

  it.effect("writes a header's level, and none where it is left out", () =>
    Effect.gen(function* () {
      const leveled = around(yield* faq([], { level: 4 }), shipping.title);
      const plain = around(yield* faq([]), shipping.title);

      expect(leveled.header.attributes.get("aria-level")).toBe("4");
      expect(plain.header.attributes.has("aria-level")).toBe(false);
    }),
  );
});
