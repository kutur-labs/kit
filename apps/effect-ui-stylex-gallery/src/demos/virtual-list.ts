import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { VirtualListScrollTarget, type VirtualListScrollTo } from "@effect/ui-kit/VirtualList";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { color, fontSize, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import { VirtualList } from "@kutur-kit/effect-ui-stylex-theme/virtual-list";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, sections } from "../demo.ts";

const styles = stylex.create({
  demo: { display: "grid", gap: space.md, inlineSize: "100%", maxInlineSize: "24rem" },
  // The app's own height, layered over the theme's 20rem.
  viewport: { blockSize: "15rem" },
  // The list part takes no padding, so the page resets a <ul>'s own on the element.
  flush: { paddingInlineStart: 0 },
  detail: { marginInlineStart: space.xs, color: color.muted },
  status: {
    margin: 0,
    color: color.muted,
    fontSize: fontSize.md,
    fontVariantNumeric: "tabular-nums",
  },
  buttons: { display: "flex", flexWrap: "wrap", gap: space.sm },
});

// Rows of text, in a viewport of the demo's height.
const Rows = VirtualList.restyle(VirtualList.rows, { viewport: styles.viewport });

const count = 10_000;

// Each row's height in pixels, the hairline under it included. Exact, so the list measures none.
const itemSize = 36;

const middle = 5000;

// A count with its thousands apart, as `10,000`. Spelled out here rather than by `Intl`, whose
// separators may differ between the server's ICU data and the browser's.
const counted = (value: number) => String(value).replaceAll(/\B(?=(\d{3})+$)/g, ",");

const Jump = Schema.Struct({ index: Schema.Int, id: Schema.Int });

// A jump as the list takes it: the row at the top of the viewport.
const toRow = ({ index, id }: typeof Jump.Type): VirtualListScrollTo => ({
  target: VirtualListScrollTarget.Index({ index }),
  align: "start",
  id,
});

const VirtualListDemoMessage = UiSchema.TaggedEnum({
  Scrolled: { first: Schema.Int, last: Schema.Int },
  PressedJump: { index: Schema.Int },
});

const VirtualListDemo = Html.component({
  name: "VirtualListDemo",
  model: Schema.Struct({
    // The rows in view, once the browser has measured the list; the server measures nothing.
    shown: Schema.NullOr(Schema.Struct({ first: Schema.Int, last: Schema.Int })),
    // Where the last jump went. Its id changes with each press, so the same row can be asked for
    // twice.
    jump: Schema.NullOr(Jump),
  }),
  message: VirtualListDemoMessage,
}).make({
  init: () => ({ shown: null, jump: null }),
  update: {
    Scrolled: ($, { first, last }) => $.evolve({ shown: { first, last } }),
    PressedJump: ($, { index }) =>
      $.evolve({ jump: (jump) => ({ index, id: (jump?.id ?? 0) + 1 }) }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.demo)).children(
          Rows(h, {
            props: {
              count,
              itemSize,
              measure: false,
              scrollTo: model.jump === null ? undefined : toRow(model.jump),
            },
            onEmit: ({ first, last }) => VirtualListDemoMessage.Scrolled({ first, last }),
            view: (virtualList) =>
              // A named region, since the keyboard focuses the viewport to scroll it.
              virtualList
                .viewport(h.div.attrs({ role: "region", "aria-label": "Issues" }))
                .children(
                  virtualList.list(h.ul.class(sx(styles.flush))).children(
                    virtualList.items.map((index) =>
                      virtualList.item({ element: h.li.key(String(index)), index }).children(
                        // The space reads the row as two words to a screen reader.
                        `Issue ${counted(index + 1)} `,
                        h.span
                          .class(sx(styles.detail))
                          .children(index % 3 === 0 ? "Closed" : "Open"),
                      ),
                    ),
                  ),
                ),
          }),
          h.p
            .class(sx(styles.status))
            .children(
              model.shown === null
                ? `${counted(count)} issues.`
                : `Issues ${counted(model.shown.first + 1)} to ${counted(model.shown.last + 1)} of ${counted(count)}.`,
            ),
          h.div.class(sx(styles.buttons)).children(
            Button(h, {
              onPress: VirtualListDemoMessage.PressedJump({ index: middle - 1 }),
            }).children(`Go to issue ${counted(middle)}`),
            Button(h, { onPress: VirtualListDemoMessage.PressedJump({ index: 0 }) }).children(
              "Back to the top",
            ),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Lists and menus",
  summary: "Renders only the rows of a long list that are in view.",
  page: (h) => VirtualListDemo(h, {}),
};
