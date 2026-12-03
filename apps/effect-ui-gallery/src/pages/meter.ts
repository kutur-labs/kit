// The Meter page: a measure within a known range, as a label and a value over a thin track the
// indicator fills in a tone, in a card of usage figures.

import type { Size, Tone } from "@kutur-kit/effect-ui-stylex/looks";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Meter, MeterContent } from "@kutur-kit/effect-ui-stylex/meter";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, row, section, stack } from "../kit.ts";

const s = stylex.create({
  column: { display: "grid", gap: space.x5, inlineSize: "100%", maxInlineSize: "22rem" },
});

const usage = [
  { key: "bandwidth", label: "Bandwidth", value: 42, max: 100, text: "42 of 100 GB" },
  { key: "builds", label: "Build minutes", value: 4_350, max: 6_000, text: "4,350 of 6,000" },
  { key: "invocations", label: "Function invocations", value: 970, max: 1_000, text: "97%" },
] as const;

const MeterPageMessage = UiSchema.TaggedEnum({ Used: {}, Freed: {} });

const sizes = [
  { size: "sm", label: "Small" },
  { size: "md", label: "Medium" },
  { size: "lg", label: "Large" },
] as const satisfies ReadonlyArray<Readonly<{ size: Size; label: string }>>;

// The tone a share of a quota warns in.
const toneOf = (share: number): Tone => (share >= 0.9 ? "danger" : "accent");

/** Meter's page. */
export const MeterPage = Html.component({
  name: "MeterPage",
  model: Schema.Struct({ used: Schema.Finite }),
  message: MeterPageMessage,
}).make({
  init: () => ({ used: 4 }),

  update: {
    Used: ($) => $.evolve({ used: (used) => Math.min(used + 2, 10) }),
    Freed: ($) => $.evolve({ used: (used) => Math.max(used - 2, 0) }),
  },

  view: (h, model) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/meter",
        title: "Meter",
        lead: "effect/ui/kit's Meter, drawn: a measure within a known range, such as storage or a quota, as a label and its value over a thin track.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Storage",
          caption:
            "The value's text is yours, here in gigabytes, and a screen reader hears it too. The fill eases to its value, and snaps under reduced motion.",
          code: 'Meter(h, { props: { value, max: 10, valueText }, view: (meter) => MeterContent(h, meter, { label: "Storage" }) })',
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          Meter(h, {
            key: "storage",
            props: { value: model.used, max: 10, valueText: `${model.used} of 10 GB` },
            view: (meter) => MeterContent(h, meter, { label: "Storage" }),
          }),
          row(h).children(
            Button(h, { size: "sm", onPress: MeterPageMessage.Used() }).children("Use 2 GB"),
            Button(h, { size: "sm", onPress: MeterPageMessage.Freed() }).children("Free 2 GB"),
          ),
        ),
      ),

      section(
        h,
        {
          id: "quotas",
          heading: "In a tone",
          caption:
            "The tone is the fill's: the accent by default, the danger color for a quota nearly spent, the text color for a quiet figure.",
          code: 'MeterContent(h, meter, { label, tone: share >= 0.9 ? "danger" : "accent" })',
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          usage.map((quota) =>
            Meter(h, {
              key: quota.key,
              props: { value: quota.value, max: quota.max, valueText: quota.text },
              view: (meter) =>
                MeterContent(h, meter, {
                  label: quota.label,
                  tone: toneOf(quota.value / quota.max),
                }),
            }),
          ),
          Meter(h, {
            key: "seats",
            props: { value: 7, max: 10, valueText: "7 of 10 seats" },
            view: (meter) => MeterContent(h, meter, { label: "Seats", tone: "neutral" }),
          }),
        ),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "The size sets the text, as a control's does, so a meter reads with the field or the button beside it. The track keeps its weight.",
          code: 'MeterContent(h, meter, { label, size: "lg" })',
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          sizes.map(({ size, label }) =>
            Meter(h, {
              key: `size-${size}`,
              props: { value: 60 },
              view: (meter) => MeterContent(h, meter, { label, size }),
            }),
          ),
        ),
      ),
    ),
});
