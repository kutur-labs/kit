// A page with every variant, tone and size of Button, and its other looks, which the browser
// tests mount and audit.

import type * as Recipe from "@kutur-kit/strict-css/Recipe";

import { Button } from "@kutur-kit/effect-ui/button";
import { Check, Chevron, Cross } from "@kutur-kit/effect-ui/icons";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { page, row, wide } from "./actions.css.ts";

import { button } from "@kutur-kit/effect-ui/button.css";

type Props = Required<Recipe.Props<typeof button>>;

export const variants = ["solid", "outline", "soft", "ghost"] as const satisfies ReadonlyArray<
  Props["variant"]
>;

export const tones = ["neutral", "accent", "danger"] as const satisfies ReadonlyArray<
  Props["tone"]
>;

export const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Props["size"]>;

export const Actions = Html.component({
  name: "Actions",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    Style.on(h, "main", page).children(
      tones.flatMap((tone) =>
        sizes.map((size) =>
          Style.on(h, "div", row)
            .key(`${tone}-${size}`)
            .children(
              variants.map((variant) =>
                Button(h, { variant, tone, size })
                  .key(variant)
                  .attr("data-look", `${variant} ${tone} ${size}`)
                  .children(`${variant} ${tone} ${size}`),
              ),
            ),
        ),
      ),
      // An icon in each cap, by size: the tests measure where it is.
      sizes.map((size) =>
        Style.on(h, "div", row)
          .key(`icons-${size}`)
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
      Style.on(h, "div", row).children(
        Button(h, { variant: "ghost", icon: "only" })
          .attr("aria-label", "Dismiss")
          .children(Cross(h)),
        Button(h, { props: { disabled: true } }).children("Disabled"),
        Button(h, { props: { disabled: true, focusableWhenDisabled: true } }).children(
          "Disabled, in the tab order",
        ),
        Button(h, { active: true }).children("Held"),
        // A link that reads as a button: the recipe on another element, every prop named.
        Style.on(h, "a", button, {
          props: {
            variant: "ghost",
            tone: undefined,
            size: undefined,
            icon: undefined,
            active: undefined,
            disabled: undefined,
          },
        })
          .attr("href", "#docs")
          .children("Docs"),
      ),
      Style.on(h, "div", row).children(Button(h, { style: wide }).children("Wide")),
    ),
});
