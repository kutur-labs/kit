// A page with every variant, tone and size of Button, and its other looks, which the browser
// tests mount and audit.

import type { Size, Tone, Variant } from "@kutur-kit/effect-ui-stylex/looks";

import { Button, buttonStyles } from "@kutur-kit/effect-ui-stylex/button";
import { Check, Chevron, Cross } from "@kutur-kit/effect-ui-stylex/icons";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

export const variants = [
  "solid",
  "outline",
  "soft",
  "ghost",
] as const satisfies ReadonlyArray<Variant>;

export const tones = ["neutral", "accent", "danger"] as const satisfies ReadonlyArray<Tone>;

export const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const s = stylex.create({
  page: { display: "grid", gap: space.x4, paddingBlock: space.x6, paddingInline: space.x6 },
  // Wide enough apart for a finger: 44px targets with room between their centres.
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x3 },
  wide: { inlineSize: "100%" },
});

export const Actions = Html.component({
  name: "Actions",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      tones.flatMap((tone) =>
        sizes.map((size) =>
          h.div
            .key(`${tone}-${size}`)
            .attrs(stylex.attrs(s.row))
            .children(
              variants.map((variant) =>
                Button(h, { element: h.button.key(variant), variant, tone, size })
                  .attr("data-look", `${variant} ${tone} ${size}`)
                  .children(`${variant} ${tone} ${size}`),
              ),
            ),
        ),
      ),
      // An icon in each cap, by size: the tests measure where it is.
      sizes.map((size) =>
        h.div
          .key(`icons-${size}`)
          .attrs(stylex.attrs(s.row))
          .children(
            Button(h, { size, icon: "start" })
              .attr("data-look", `start ${size}`)
              .children(Check(h), "Done"),
            Button(h, { size, icon: "end" })
              .attr("data-look", `end ${size}`)
              .children("More", Chevron(h)),
            Button(h, { size, icon: "only" })
              .attrs({ "data-look": `only ${size}`, "aria-label": `Close, ${size}` })
              .children(Cross(h)),
          ),
      ),
      h.div
        .attrs(stylex.attrs(s.row))
        .children(
          Button(h, { variant: "ghost", icon: "only" })
            .attr("aria-label", "Dismiss")
            .children(Cross(h)),
          Button(h, { props: { disabled: true } }).children("Disabled"),
          Button(h, { props: { disabled: true, focusableWhenDisabled: true } }).children(
            "Disabled, in the tab order",
          ),
          Button(h, { active: true }).children("Held"),
          h.a
            .attrs({ href: "#docs", ...stylex.attrs(buttonStyles({ variant: "ghost" })) })
            .children("Docs"),
        ),
      h.div.attrs(stylex.attrs(s.row)).children(Button(h, { style: s.wide }).children("Wide")),
    ),
});
