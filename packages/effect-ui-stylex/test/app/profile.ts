// A paragraph with a link that a PreviewCard previews, as `PreviewCardLink` and
// `PreviewCardContent` draw them. The render and browser tests mount it.

import { popup } from "@kutur-kit/effect-ui-stylex/looks";
import {
  PreviewCard,
  PreviewCardArrow,
  PreviewCardContent,
  PreviewCardLink,
} from "@kutur-kit/effect-ui-stylex/preview-card";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const s = stylex.create({
  page: { maxInlineSize: "32rem", paddingBlock: "8rem", paddingInline: space.x6 },
  text: { margin: 0 },
});

const Message = UiSchema.TaggedEnum({ Opened: {}, Closed: {} });

export const Profile = Html.component({
  name: "Profile",
  props: Schema.Struct({
    /** Whether the card shows as the page starts. */
    open: Schema.Boolean,
  }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open }),

  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
  },

  view: (h, model) =>
    PreviewCard(h, {
      props: { open: model.open, sideOffset: 6 },
      onEmit: {
        RequestedOpen: () => Message.Opened(),
        RequestedClose: () => Message.Closed(),
        Settled: () => undefined,
      },
      view: (previewCard) =>
        h.main.attrs(stylex.attrs(s.page)).children(
          h.p.attrs(stylex.attrs(s.text)).children(
            "The engine was first described by ",
            PreviewCardLink(h, previewCard, {
              href: "#ada",
              delay: 300,
              closeDelay: 200,
            }).children("Ada Lovelace"),
            " in her notes of 1843.",
          ),
          PreviewCardContent(h, previewCard)?.children(
            PreviewCardArrow(h, previewCard),
            h.strong.attrs(stylex.attrs(popup.title)).children("Ada Lovelace"),
            h.p
              .attrs(stylex.attrs(popup.description))
              .children("Wrote the first program for Babbage's Analytical Engine."),
          ),
        ),
    }),
});
