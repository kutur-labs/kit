// A page of Meters and Progress bars: the storage in use, which buttons move, a battery in the
// danger tone, an upload that advances and a sync whose progress is unknown. The render and
// browser tests mount it.

import type { Size, Tone } from "@kutur-kit/effect-ui-stylex/looks";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Meter, MeterContent } from "@kutur-kit/effect-ui-stylex/meter";
import { Progress, ProgressContent } from "@kutur-kit/effect-ui-stylex/progress";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const tones = ["neutral", "accent", "danger"] as const satisfies ReadonlyArray<Tone>;

const s = stylex.create({
  page: {
    display: "grid",
    gap: space.x6,
    maxInlineSize: "22rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  },
  row: { display: "flex", gap: space.x2 },
});

const Message = UiSchema.TaggedEnum({ Used: {}, Freed: {}, Advanced: {}, Reset: {} });

export const Usage = Html.component({
  name: "Usage",
  props: Schema.Struct({
    /** The storage in use as the page starts, of 10 GB. */
    used: Schema.Finite,
    /** The upload's share as the page starts, or `null` while it is unknown. */
    uploaded: Schema.NullOr(Schema.Finite),
    size: Schema.optional(Schema.Literals(sizes)),
    tone: Schema.optional(Schema.Literals(tones)),
  }),
  model: Schema.Struct({ used: Schema.Finite, uploaded: Schema.NullOr(Schema.Finite) }),
  message: Message,
}).make({
  init: ($) => ({ used: $.props.used, uploaded: $.props.uploaded }),

  update: {
    Used: ($) => $.evolve({ used: (used) => Math.min(used + 2, 10) }),
    Freed: ($) => $.evolve({ used: (used) => Math.max(used - 2, 0) }),
    Advanced: ($) => $.evolve({ uploaded: (uploaded) => Math.min((uploaded ?? 0) + 25, 100) }),
    Reset: ($) => $.evolve({ uploaded: 0 }),
  },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      Meter(h, {
        key: "storage",
        props: { value: model.used, max: 10, valueText: `${model.used} of 10 GB` },
        view: (meter) =>
          MeterContent(h, meter, { label: "Storage", size: h.props.size, tone: h.props.tone }),
      }),
      h.div
        .attrs(stylex.attrs(s.row))
        .children(
          Button(h, { size: "sm", onPress: Message.Used() }).children("Use 2 GB"),
          Button(h, { size: "sm", onPress: Message.Freed() }).children("Free 2 GB"),
        ),
      Meter(h, {
        key: "battery",
        props: { value: 15 },
        view: (meter) => MeterContent(h, meter, { label: "Battery", tone: "danger" }),
      }),
      Progress(h, {
        key: "upload",
        props: { value: model.uploaded },
        view: (progress) =>
          ProgressContent(h, progress, {
            label: "Uploading poems.zip",
            size: h.props.size,
            tone: h.props.tone,
          }),
      }),
      h.div
        .attrs(stylex.attrs(s.row))
        .children(
          Button(h, { size: "sm", onPress: Message.Advanced() }).children("Advance"),
          Button(h, { size: "sm", onPress: Message.Reset() }).children("Reset"),
        ),
      Progress(h, {
        key: "sync",
        props: { value: null, valueText: "Checking for changes" },
        view: (progress) => ProgressContent(h, progress, { label: "Syncing library" }),
      }),
    ),
});
