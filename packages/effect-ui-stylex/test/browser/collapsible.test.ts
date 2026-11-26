// A Collapsible's closed panel with `hiddenUntilFound`, in a browser: @effect/ui-kit marks it as
// in its starting style for as long as it is closed, which `audit` must not take for a transition
// that has yet to end.
import { Collapsible } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { CollapsibleStyle } from "../../src/index.ts";
import { audit, recordMotion } from "../../src/testing.ts";

recordMotion();

const s = stylex.create({
  // A button that passes the audit, with the browser's own focus ring.
  trigger: {
    minBlockSize: 44,
    paddingInline: 16,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: "currentColor",
    backgroundColor: "transparent",
    color: "inherit",
    font: "inherit",
  },
  panel: { transitionProperty: "opacity", transitionDuration: "150ms" },
  collapsed: { opacity: 0 },
});

const Answer = CollapsibleStyle.styled(Collapsible, {
  trigger: s.trigger,
  panel: (state) => [s.panel, state.transitionStatus !== null && s.collapsed],
});

const Faq = Html.component({
  name: "Faq",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Answer(h, {
      props: { open: false, hiddenUntilFound: true },
      onEmit: { Toggled: () => undefined, Settled: () => undefined },
      view: (collapsible) =>
        collapsible
          .root(h.div)
          .children(
            collapsible.trigger(h.button).children("Which sizes are there?"),
            collapsible.panel(h.div.attr("data-testid", "panel"))?.children("Small and large."),
          ),
    }),
});

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

it.live("audit measures a page with a closed panel that is hidden until found", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(Faq, {}, root);

    const panel = root.querySelector("[data-testid=panel]");

    // The state CollapsibleStyle's docs name: closed, and in its starting style all the while.
    expect(panel?.getAttribute("hidden")).toBe("until-found");
    expect(panel?.hasAttribute("data-starting-style")).toBe(true);

    expect(yield* Effect.promise(() => audit({ level: "AA" }))).toEqual([]);
  }),
);
