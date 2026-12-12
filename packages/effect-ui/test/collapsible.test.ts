// Collapsible on the server, with no browser: the trigger and the panel, open, closed and kept in
// the page for find-in-page.
import type { Html } from "effect/ui/html";

import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleRoot,
  CollapsibleTrigger,
} from "../src/components/collapsible.ts";
import { done, drawn, type Message } from "./draw.ts";
import { properties, rules, valueOf, withAttribute, withText, type Rendered } from "./html.ts";

type Props = NonNullable<Parameters<typeof Collapsible<Message, never>>[1]["props"]>;

const title = "Can I send it as a gift?";

const answer = "Yes: add a note at checkout.";

const details = (props: Props, size?: "sm" | "lg") =>
  drawn((h: Html.H<Message>) =>
    Collapsible(h, {
      props,
      onEmit: { Toggled: done, Settled: () => undefined },
      view: (collapsible) =>
        CollapsibleRoot(h, collapsible, { size }).children(
          CollapsibleTrigger(h, collapsible).children(title),
          CollapsiblePanel(h, collapsible)?.children(h.p.children(answer)),
        ),
    }),
  );

const triggerOf = (all: ReadonlyArray<Rendered>) => withText(all, title);

const chevronOf = (all: ReadonlyArray<Rendered>) => {
  const chevron = all.find(
    (element) => element.tag === "span" && element.ancestors[0] === triggerOf(all),
  );

  if (chevron === undefined) throw new Error("The trigger holds no chevron.");

  return chevron;
};

const panelOf = (all: ReadonlyArray<Rendered>) => {
  const [panel] = withText(all, answer).ancestors;

  if (panel === undefined) throw new Error("The answer is in no panel.");

  return panel;
};

describe("Collapsible", () => {
  it.effect("draws the trigger and, while open, the panel under it in the root", () =>
    Effect.gen(function* () {
      const all = yield* details({ open: true });
      const trigger = triggerOf(all);
      const panel = panelOf(all);

      expect(trigger.tag).toBe("button");
      expect(trigger.attributes.get("aria-expanded")).toBe("true");
      expect(trigger.attributes.get("aria-controls")).toBe(panel.attributes.get("id"));
      expect(panel.ancestors[0]).toBe(trigger.ancestors[0]);
      // A row as wide as its root, its label at the start and the chevron at the end.
      expect(valueOf(trigger, "inline-size")).toBe("100%");
      expect(valueOf(trigger, "justify-content")).toBe("space-between");
      expect(valueOf(chevronOf(all), "rotate")).toBe("180deg");
    }),
  );

  it.effect("draws the chevron after what its caller chains on the trigger", () =>
    Effect.gen(function* () {
      const all = yield* drawn((h: Html.H<Message>) =>
        Collapsible(h, {
          props: { open: false },
          onEmit: { Toggled: done, Settled: () => undefined },
          view: (collapsible) =>
            CollapsibleRoot(h, collapsible).children(
              CollapsibleTrigger(h, collapsible)
                .id("more")
                .children(h.b.children("Shipping"), h.i.children("2 days")),
            ),
        }),
      );

      const trigger = withAttribute(all, "id", "more");

      expect(
        all.filter((element) => element.ancestors[0] === trigger).map(({ tag }) => tag),
      ).toEqual(["b", "i", "span"]);
    }),
  );

  it.effect("draws no panel while closed, and the chevron unturned", () =>
    Effect.gen(function* () {
      const all = yield* details({ open: false });

      expect(all.some(({ text }) => text === answer)).toBe(false);
      expect(triggerOf(all).attributes.get("aria-expanded")).toBe("false");
      expect(properties(chevronOf(all))).not.toContain("rotate");
    }),
  );

  it.effect("sizes the panel by the height effect/ui/kit measures, and clips it there", () =>
    Effect.gen(function* () {
      const panel = panelOf(yield* details({ open: true }));

      expect(valueOf(panel, "block-size")).toBe("var(--collapsible-panel-height)");
      expect(valueOf(panel, "overflow-block")).toBe("clip");
      expect(panel.attributes.get("style")).toContain("--collapsible-panel-height:");
    }),
  );

  it.effect("keeps a findable panel in the page closed, at its first frame's look", () =>
    Effect.gen(function* () {
      const panel = panelOf(yield* details({ open: false, hiddenUntilFound: true }));
      // The look that closes it keys on this attribute, which find-in-page removes.
      const first = rules(panel).filter(({ when }) => when.includes("[data-starting-style]"));

      expect(panel.attributes.get("hidden")).toBe("until-found");
      expect(panel.attributes.has("data-starting-style")).toBe(true);
      expect(first.flatMap(({ declares }) => declares).sort()).toEqual([
        "block-size:0",
        "opacity:0",
      ]);
    }),
  );

  it.effect("dims a disabled trigger", () =>
    Effect.gen(function* () {
      const enabled = triggerOf(yield* details({ open: false }));
      const disabled = triggerOf(yield* details({ open: false, disabled: true }));

      expect(disabled.attributes.has("disabled")).toBe(true);
      expect(valueOf(disabled, "opacity")).toBe(".5");
      expect(properties(enabled)).not.toContain("opacity");
    }),
  );

  it.effect("sets the size of the trigger and the panel on the root", () =>
    Effect.gen(function* () {
      const rootOf = (all: ReadonlyArray<Rendered>) => triggerOf(all).ancestors[0];
      const plain = rootOf(yield* details({ open: false }));
      const small = rootOf(yield* details({ open: false }, "sm"));
      const large = rootOf(yield* details({ open: false }, "lg"));

      expect(plain?.classes).not.toEqual(small?.classes);
      expect(small?.classes).not.toEqual(large?.classes);
    }),
  );
});
