// What PreviewCardStyle relies on that only a browser shows: the CSS it adds for a PreviewCard to
// work. test/browser/popover.test.ts measures what the mounts of every anchored popup write.
import { PreviewCard } from "@effect/ui-kit";
import { BrowserHost, Html } from "@effect/ui/html";
import { it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { expect } from "vitest";

import { PreviewCardStyle } from "../../src/index.ts";

const s = stylex.create({
  // Taller than the viewport, so the portal's own box, at the document's origin, scrolls away.
  page: { minBlockSize: "300vh" },
  popup: { padding: 8 },
});

const Preview = PreviewCardStyle.styled(PreviewCard, { popup: s.popup });

const onEmit = {
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  Settled: () => undefined,
};

const Article = Html.component({
  name: "Article",
  props: Schema.Struct({ open: Schema.Boolean }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Preview(h, {
      props: h.props,
      onEmit,
      view: (previewCard) =>
        h.main
          .class(stylex.props(s.page).className)
          .children(
            previewCard.trigger({ element: h.a.attr("href", "/typography") }).children("type"),
            previewCard
              .portal(h.div)
              ?.children(
                previewCard.backdrop(h.div.attr("data-testid", "backdrop")),
                previewCard
                  .positioner(h.div)
                  .children(previewCard.popup(h.div).children("The art of arranging type.")),
              ),
          ),
    }),
});

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) =>
    Effect.sync(() => {
      element.remove();
      window.scrollTo(0, 0);
    }),
);

const boxOf = (element: Element | null) => {
  const { x, y, width, height } = element?.getBoundingClientRect() ?? new DOMRect();

  return { x, y, width, height };
};

it.live("a styled PreviewCard's backdrop covers the page, wherever the page is scrolled to", () =>
  Effect.gen(function* () {
    const root = yield* container;

    yield* BrowserHost.mountEffect(Article, { open: true }, root);

    const backdrop = () => root.ownerDocument.querySelector("[data-testid=backdrop]");
    const covered = { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };

    yield* Effect.promise(() => expect.poll(() => boxOf(backdrop())).toEqual(covered));

    window.scrollTo(0, window.innerHeight);

    expect(window.scrollY).toBeGreaterThan(0);
    expect(boxOf(backdrop())).toEqual(covered);
  }),
);
