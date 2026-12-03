// The VirtualList page: ten thousand issues in a card that renders the rows in view, and buttons
// that jump to one.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { color, font, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import {
  VirtualList,
  VirtualListItem,
  VirtualListList,
  VirtualListViewport,
} from "@kutur-kit/effect-ui-stylex/virtual-list";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { VirtualListScrollTarget, type VirtualListScrollTo } from "effect/ui/kit/VirtualList";

import { pageHeader, section, stack } from "../kit.ts";

const count = 10_000;

// Each row's height in pixels, the hairline under it included: a control's. Exact, so the list
// measures none.
const itemSize = 36;

const middle = 5000;

// A count with its thousands apart, as `10,000`. Spelled out here rather than by `Intl`, whose
// separators may differ between the server's ICU data and the browser's.
const counted = (value: number) => String(value).replaceAll(/\B(?=(\d{3})+$)/g, ",");

const s = stylex.create({
  demo: { display: "grid", gap: space.x3, inlineSize: "100%", maxInlineSize: "26rem" },
  // The app's own height, over the card's 20rem.
  viewport: { blockSize: "15rem" },
  detail: { marginInlineStart: space.x2, color: color.fgMuted, fontWeight: font.quiet },
  status: {
    margin: 0,
    color: color.fgMuted,
    fontSize: font.md,
    fontVariantNumeric: "tabular-nums",
    fontWeight: font.quiet,
    lineHeight: font.lineMd,
  },
  buttons: { display: "flex", flexWrap: "wrap", gap: space.x2 },
});

const Jump = Schema.Struct({ index: Schema.Int, id: Schema.Int });

// A jump as the list takes it: the row at the top of the viewport.
const toRow = ({ index, id }: typeof Jump.Type): VirtualListScrollTo => ({
  target: VirtualListScrollTarget.Index({ index }),
  align: "start",
  id,
});

const VirtualListPageMessage = UiSchema.TaggedEnum({
  Scrolled: { first: Schema.Int, last: Schema.Int },
  PressedJump: { index: Schema.Int },
});

/** VirtualList's page. */
export const VirtualListPage = Html.component({
  name: "VirtualListPage",
  model: Schema.Struct({
    // The rows in view, once the browser has measured the list; the server measures nothing.
    shown: Schema.NullOr(Schema.Struct({ first: Schema.Int, last: Schema.Int })),
    // Where the last jump went. Its id changes with each press, so the same row can be asked for
    // twice.
    jump: Schema.NullOr(Jump),
  }),
  message: VirtualListPageMessage,
}).make({
  init: () => ({ shown: null, jump: null }),

  update: {
    Scrolled: ($, { first, last }) => $.evolve({ shown: { first, last } }),
    PressedJump: ($, { index }) =>
      $.evolve({ jump: (jump) => ({ index, id: (jump?.id ?? 0) + 1 }) }),
  },

  view: (h, model) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/virtual-list",
        title: "VirtualList",
        lead: "The elements of effect/ui/kit's VirtualList, drawn: a card that scrolls and renders only the rows near what it shows, each a control's height over a hairline.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Ten thousand rows",
          caption:
            "The scrollbar is the whole list's, the rows are drawn as they come into view, and a button scrolls to one.",
          code: "VirtualListItem(h, list, index).children(`Issue ${index + 1}`)",
        },
        h.div.attrs(stylex.attrs(s.demo)).children(
          VirtualList(h, {
            props: {
              count,
              itemSize,
              measure: false,
              scrollTo: model.jump === null ? undefined : toRow(model.jump),
            },
            onEmit: ({ first, last }) => VirtualListPageMessage.Scrolled({ first, last }),
            view: (list) =>
              // A named region, since the keyboard focuses the viewport to scroll it.
              VirtualListViewport(h, list, { style: s.viewport })
                .attrs({ role: "region", "aria-label": "Issues" })
                .children(
                  VirtualListList(h, list).children(
                    list.items.map((index) =>
                      VirtualListItem(h, list, index).children(
                        // The space reads the row as two words to a screen reader.
                        `Issue ${counted(index + 1)} `,
                        h.span
                          .attrs(stylex.attrs(s.detail))
                          .children(index % 3 === 0 ? "Closed" : "Open"),
                      ),
                    ),
                  ),
                ),
          }),
          h.p
            .attrs(stylex.attrs(s.status))
            .children(
              model.shown === null
                ? `${counted(count)} issues.`
                : `Issues ${counted(model.shown.first + 1)} to ${counted(model.shown.last + 1)} of ${counted(count)}.`,
            ),
          h.div.attrs(stylex.attrs(s.buttons)).children(
            Button(h, {
              onPress: VirtualListPageMessage.PressedJump({ index: middle - 1 }),
            }).children(`Go to issue ${counted(middle)}`),
            Button(h, {
              variant: "ghost",
              onPress: VirtualListPageMessage.PressedJump({ index: 0 }),
            }).children("Back to the top"),
          ),
        ),
      ),
    ),
});
