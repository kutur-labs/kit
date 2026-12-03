// The Toggle page: buttons that stay pressed, their looks and states, and one restyled into a
// pill.

import { Icon, type Draws } from "@kutur-kit/effect-ui-stylex/icons";
import { Toggle } from "@kutur-kit/effect-ui-stylex/toggle";
import { color, font, radius, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, row, section, stack } from "../kit.ts";

const Name = Schema.Literals(["bold", "italic", "unread", "star", "pin", "mute"]);

type Name = typeof Name.Type;

const s = stylex.create({
  column: { display: "grid", justifyItems: "center", gap: space.x4 },
  sample: {
    margin: 0,
    maxInlineSize: "24rem",
    color: color.fg,
    fontSize: font.lg,
    fontWeight: font.regular,
    lineHeight: font.lineLg,
    textAlign: "center",
  },
  bold: { fontWeight: font.semibold },
  italic: { fontStyle: "italic" },
  // A restyle of the app's own: round all the way.
  pill: {
    borderRadius: {
      default: radius.full,
      "@supports (corner-shape: squircle)": radius.full,
    },
    cornerShape: "round",
  },
});

const Star = <Msg>(h: Draws<Msg>) =>
  Icon(h, "m8 2.5 1.7 3.45 3.8.55-2.75 2.7.65 3.8L8 11.2 4.6 13l.65-3.8L2.5 6.5l3.8-.55Z");

const Pin = <Msg>(h: Draws<Msg>) =>
  Icon(h, "M6 2.5h4", "M6.75 2.5v4L4.5 9h7l-2.25-2.5v-4", "M8 9v4.5");

const Mute = <Msg>(h: Draws<Msg>) =>
  Icon(h, "M2.5 6h2.25L8 3.25v9.5L4.75 10H2.5Z", "m10.5 6 3 3", "m13.5 6-3 3");

const TogglePageMessage = UiSchema.TaggedEnum({
  Toggled: { name: Name, pressed: Schema.Boolean },
});

/** Toggle's page. */
export const TogglePage = Html.component({
  name: "TogglePage",
  model: Schema.Struct({ pressed: Schema.Array(Name) }),
  message: TogglePageMessage,
}).make({
  init: () => ({ pressed: ["bold", "star"] }),

  update: {
    Toggled: ($, { name, pressed }) =>
      $.evolve({
        pressed: (all) => (pressed ? [...all, name] : all.filter((other) => other !== name)),
      }),
  },

  view: (h, model) => {
    // What every toggle of the page passes: its state, and the message a press sends.
    const held = (name: Name) => ({
      props: { pressed: model.pressed.includes(name) },
      onToggle: ({ pressed }: Readonly<{ pressed: boolean }>) =>
        TogglePageMessage.Toggled({ name, pressed }),
    });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/toggle",
        title: "Toggle",
        lead: "effect/ui/kit's Toggle, drawn: a Button of the same variant, tone and size, which keeps a deeper tint while it is pressed.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Pressed or not",
          caption:
            "A press, Enter or Space presses it and the next releases it. Its name stays the same: aria-pressed says which state it is in.",
          code: 'Toggle(h, { props: { pressed }, onToggle }).children("Bold")',
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(
            row(h).children(
              Toggle(h, held("bold")).children("Bold"),
              Toggle(h, held("italic")).children("Italic"),
            ),
            h.p
              .attrs(
                stylex.attrs(
                  s.sample,
                  model.pressed.includes("bold") && s.bold,
                  model.pressed.includes("italic") && s.italic,
                ),
              )
              .children("The quick brown fox jumps over the lazy dog."),
          ),
      ),

      section(
        h,
        {
          id: "looks",
          heading: "Outline and ghost, with icons",
          caption:
            "Outline on a page, ghost in a toolbar. An icon alone makes a square, named by aria-label. A tone tints the pressed look.",
          code: 'Toggle(h, { variant: "ghost", icon: "only", tone: "accent", props, onToggle })',
        },
        row(h).children(
          Toggle(h, { ...held("star"), icon: "only", tone: "accent" })
            .attr("aria-label", "Star")
            .children(Star(h)),
          Toggle(h, { ...held("pin"), icon: "start" }).children(Pin(h), "Pin"),
          Toggle(h, { ...held("mute"), variant: "ghost", icon: "only" })
            .attr("aria-label", "Mute")
            .children(Mute(h)),
        ),
      ),

      section(
        h,
        {
          id: "disabled",
          heading: "Disabled",
          caption:
            "A disabled toggle is dimmed, keeps its state and leaves the tab order: Tab passes it.",
          code: "Toggle(h, { props: { pressed: true, disabled: true } })",
        },
        row(h).children(
          Toggle(h, { props: { pressed: true, disabled: true } }).children("Archived"),
          Toggle(h, { props: { pressed: false, disabled: true } }).children("Shared"),
        ),
      ),

      section(
        h,
        {
          id: "pill",
          heading: "Restyled",
          caption: "style is applied last: this one is round all the way.",
          code: "Toggle(h, { props, onToggle, style: s.pill })",
        },
        Toggle(h, { ...held("unread"), style: s.pill }).children("Unread only"),
      ),
    );
  },
});
