// The Switch page: settings that turn on and off, their states and their sizes.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { sizes as sized } from "@kutur-kit/effect-ui-stylex/looks";
import { Switch, SwitchRoot } from "@kutur-kit/effect-ui-stylex/switch";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { captionOf, choiceRow } from "../choices.ts";
import { pageHeader, section, stack } from "../kit.ts";

const Setting = Schema.Literals(["drafts", "notify", "sm", "md", "lg"]);

type Setting = typeof Setting.Type;

const sizes = [
  { size: "sm", label: "Small" },
  { size: "md", label: "Medium" },
  { size: "lg", label: "Large" },
] as const satisfies ReadonlyArray<Readonly<{ size: Size; label: string }>>;

const s = stylex.create({
  column: { display: "grid", inlineSize: "100%", maxInlineSize: "22rem" },
});

const SwitchPageMessage = UiSchema.TaggedEnum({
  Toggled: { setting: Setting, checked: Schema.Boolean },
});

type Message = typeof SwitchPageMessage.Type;

type Props = Readonly<{ checked: boolean; disabled?: boolean; readOnly?: boolean }>;

/** Switch's page. */
export const SwitchPage = Html.component({
  name: "SwitchPage",
  model: Schema.Struct({ on: Schema.Array(Setting) }),
  message: SwitchPageMessage,
}).make({
  init: () => ({ on: ["notify", "md"] }),

  update: {
    Toggled: ($, { setting, checked }) =>
      $.evolve({
        on: (on) => (checked ? [...on, setting] : on.filter((name) => name !== setting)),
      }),
  },

  view: (h, model) => {
    // A switch named by the label beside it, and described by the caption under that.
    const setting = (
      id: string,
      label: string,
      props: Props,
      onToggle?: (checked: boolean) => Message,
      caption?: string,
    ) =>
      Switch(h, {
        props,
        onToggle: onToggle === undefined ? undefined : ({ checked }) => onToggle(checked),
        view: (parts) => {
          const root = SwitchRoot(h, parts).attr("id", id);

          return choiceRow(h, {
            id,
            mark: caption === undefined ? root : root.attr("aria-describedby", captionOf(id)),
            label,
            caption,
          });
        },
      });

    const held = (name: Setting) => ({ checked: model.on.includes(name) });

    const toggle = (name: Setting) => (checked: boolean) =>
      SwitchPageMessage.Toggled({ setting: name, checked });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/switch",
        title: "Switch",
        lead: "effect/ui/kit's Switch, drawn: a track as tall as the line beside it, in the cap of a row as tall as a control, its thumb sliding to the end once on.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Settings",
          caption:
            "A press on the switch or on its label turns it on or off, and so do Space and Enter. Off, a field's fill in a hairline at 3:1; on, the accent.",
          code: "Switch(h, { props: { checked }, onToggle, view: (parts) => SwitchRoot(h, parts) })",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(
            setting(
              "drafts",
              "Delete old drafts",
              held("drafts"),
              toggle("drafts"),
              "Drafts untouched for 30 days.",
            ),
            setting(
              "notify",
              "Notifications",
              held("notify"),
              toggle("notify"),
              "A message when someone replies.",
            ),
          ),
      ),

      section(
        h,
        {
          id: "states",
          heading: "Disabled and read-only",
          caption:
            "A disabled switch is dimmed and takes no press. A read-only one keeps its look and its place in the tab order.",
          code: "Switch(h, { props: { checked, readOnly: true }, view })",
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          setting("two-factor", "Two-factor sign-in, set by your organisation", {
            checked: true,
            disabled: true,
          }),
          setting("beta", "Beta features, off for this plan", { checked: false, readOnly: true }),
        ),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "The track is the line tall and its thumb two pixels inside it, at every size. Put the size on what holds the row.",
          code: "h.div.attrs(stylex.attrs(sizes.lg)).children(choiceRow)",
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          sizes.map(({ size, label }) =>
            h.div
              .key(size)
              .attrs(stylex.attrs(sized[size]))
              .children(setting(`size-${size}`, label, held(size), toggle(size))),
          ),
        ),
      ),
    );
  },
});
