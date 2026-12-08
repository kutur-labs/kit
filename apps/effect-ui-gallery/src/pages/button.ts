// The Button page: its variants, tones, sizes and states, and the ways an app
// makes it its own.

import { Button, type ButtonOptions } from "@kutur-kit/effect-ui/button";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { ArrowRight, Plus, Trash, pageHeader, row, section, stack } from "../kit.ts";
import { buttons } from "./pages.css.ts";

import { button } from "@kutur-kit/effect-ui/button.css";

/** The app's own button: the library's, with one more look. A function, as the library's is. */
const LinkButton = <Msg, R = never>(
  h: Html.H<Msg>,
  options: Omit<ButtonOptions<Msg, R>, "variant" | "style"> = {},
) => Button(h, { ...options, variant: "ghost", style: buttons.link });

// Every prop of the button's recipe, each left to its default.
const unset = {
  variant: undefined,
  tone: undefined,
  size: undefined,
  icon: undefined,
  active: undefined,
  disabled: undefined,
};

const ButtonPageMessage = UiSchema.TaggedEnum({ PressedAdd: {}, PressedReset: {} });

/** Button's page. */
export const ButtonPage = Html.component({
  name: "ButtonPage",
  model: Schema.Struct({ count: Schema.Int }),
  message: ButtonPageMessage,
}).make({
  init: () => ({ count: 0 }),

  update: {
    PressedAdd: ($) => $.evolve({ count: (count) => count + 1 }),
    PressedReset: ($) => $.evolve({ count: 0 }),
  },

  view: (h, model) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui/button",
        title: "Button",
        lead: "effect/ui/kit's Button, drawn: call it as you would Button, with a variant, a tone and a size beside props and onPress.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Variants",
          caption:
            "Solid for the one main action of a view, outline for the rest, soft and ghost where a row of actions should stay quiet.",
          code: 'Button(h, { variant: "solid", onPress: Message.PressedAdd() })',
        },
        row(h).children(
          Button(h, { variant: "solid", onPress: ButtonPageMessage.PressedAdd() }).children(
            "Add one",
          ),
          // Disabled, it keeps its place in the tab order, so a keyboard finds it and hears why.
          Button(h, {
            props: { disabled: model.count === 0, focusableWhenDisabled: true },
            onPress: ButtonPageMessage.PressedReset(),
          }).children("Reset"),
          Button(h, { variant: "soft" }).children("Soft"),
          Button(h, { variant: "ghost" }).children("Ghost"),
          Style.on(h, "output", buttons.count).children(`Count: ${model.count}`),
        ),
      ),

      section(
        h,
        {
          id: "tones",
          heading: "Tones",
          caption:
            "Neutral, accent for the brand's action and danger for one that destroys. A tone sets two custom properties on the button, and every variant draws with them.",
          code: 'Button(h, { variant: "soft", tone: "danger" })',
        },
        Style.on(h, "div", buttons.rows).children(
          (["neutral", "accent", "danger"] as const).map((name) =>
            row(h)
              .key(name)
              .children(
                Button(h, { variant: "solid", tone: name }).children("Solid"),
                Button(h, { variant: "outline", tone: name }).children("Outline"),
                Button(h, { variant: "soft", tone: name }).children("Soft"),
                Button(h, { variant: "ghost", tone: name }).children("Ghost"),
              ),
          ),
        ),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "24, 32 and 38 pixels tall at the package's density, which a theme scales. Under a finger every size is at least 44.",
          code: 'Button(h, { size: "lg" })',
        },
        row(h).children(
          Button(h, { size: "sm" }).children("Small"),
          Button(h, { size: "md" }).children("Medium"),
          Button(h, { size: "lg" }).children("Large"),
          Button(h, { variant: "solid", size: "sm" }).children("Small"),
          Button(h, { variant: "solid", size: "md" }).children("Medium"),
          Button(h, { variant: "solid", size: "lg" }).children("Large"),
        ),
      ),

      section(
        h,
        {
          id: "icons",
          heading: "With an icon",
          caption:
            "An icon is as tall as the label's line. Say which end holds one, and that end's padding is what the height leaves around the line, so the icon sits in the corner's own curve. One icon alone makes a square, and aria-label names it.",
          code: 'Button(h, { icon: "start" }).children(Plus(h), "New project")',
        },
        row(h).children(
          Button(h, { variant: "solid", icon: "start" }).children(Plus(h), "New project"),
          Button(h, { icon: "end" }).children("Continue", ArrowRight(h)),
          Button(h, { icon: "only" }).attr("aria-label", "Add").children(Plus(h)),
          Button(h, { variant: "soft", tone: "danger", icon: "only" })
            .attr("aria-label", "Delete")
            .children(Trash(h)),
          Button(h, { variant: "ghost", icon: "only", size: "sm" })
            .attr("aria-label", "Add a row")
            .children(Plus(h)),
        ),
      ),

      section(
        h,
        {
          id: "states",
          heading: "States",
          caption:
            "Disabled dims the button and takes the pointer from it. Active keeps the look it has under the pointer, for the trigger of an open popup.",
          code: "Button(h, { active: dialog.open })",
        },
        row(h).children(
          Button(h, { variant: "solid", props: { disabled: true } }).children("Disabled"),
          Button(h, { props: { disabled: true } }).children("Disabled"),
          Button(h, { variant: "soft", props: { disabled: true } }).children("Disabled"),
          Button(h, { active: true }).children("Active"),
          Button(h, { variant: "ghost", active: true }).children("Active"),
        ),
      ),

      section(
        h,
        {
          id: "restyle",
          heading: "Your own",
          caption:
            "An override replaces properties of the button it is passed to. A tone of your own is a theme of two tokens, and a variant of your own is a function that calls the package's.",
          code: 'Button(h, { variant: "soft", style: violet })',
        },
        row(h).children(
          Button(h, { variant: "solid", style: buttons.violet }).children("Violet"),
          Button(h, { variant: "soft", style: buttons.violet }).children("Violet"),
          Button(h, { variant: "outline", style: buttons.violet }).children("Violet"),
          LinkButton(h).children("A link button"),
        ),
      ),

      section(
        h,
        {
          id: "links",
          heading: "On another element",
          caption: "The recipe is a value, so a link takes the button's look without being one.",
          code: 'Style.on(h, "a", button, { props }).attr("href", href)',
        },
        row(h).children(
          Style.on(h, "a", button, { props: { ...unset, variant: "outline", icon: "end" } })
            .attr("href", "/")
            .children("Overview", ArrowRight(h)),
          Style.on(h, "a", button, { props: { ...unset, variant: "solid", tone: "accent" } })
            .attr("href", "/select")
            .children("Select"),
        ),
      ),
    ),
});
