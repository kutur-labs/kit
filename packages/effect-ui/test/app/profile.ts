// A paragraph with a link that a PreviewCard previews, as `PreviewCardLink` and
// `PreviewCardContent` draw them. The render and browser tests mount it.

import { popup } from "@kutur-kit/effect-ui/looks";
import {
  PreviewCard,
  PreviewCardArrow,
  PreviewCardContent,
  PreviewCardLink,
} from "@kutur-kit/effect-ui/preview-card";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { s } from "./profile.css.ts";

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
        Style.on(h, "main", s.page).children(
          Style.on(h, "p", s.text).children(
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
            Style.on(h, "strong", popup.title).children("Ada Lovelace"),
            Style.on(h, "p", popup.description).children(
              "Wrote the first program for Babbage's Analytical Engine.",
            ),
          ),
        ),
    }),
});
