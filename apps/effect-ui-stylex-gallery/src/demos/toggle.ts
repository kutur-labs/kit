import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Toggle } from "@kutur-kit/effect-ui-stylex-theme/toggle";
import { fontSize, fontWeight, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  editor: { display: "grid", justifyItems: "start", gap: space.md },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  // The line the toggles format.
  sample: { margin: 0, fontSize: fontSize.md },
  bold: { fontWeight: fontWeight.strong },
  italic: { fontStyle: "italic" },
  // A pill, for a filter that stands among others.
  pill: { borderRadius: 9999 },
});

const Pill = Toggle.restyle({ root: styles.pill });

const Format = Schema.Literals(["bold", "italic"]);

const ToggleDemoMessage = UiSchema.TaggedEnum({
  ToggledFormat: { format: Format, pressed: Schema.Boolean },
  ToggledUnread: { pressed: Schema.Boolean },
});

const ToggleDemo = Html.component({
  name: "ToggleDemo",
  model: Schema.Struct({ bold: Schema.Boolean, italic: Schema.Boolean, unread: Schema.Boolean }),
  message: ToggleDemoMessage,
}).make({
  init: () => ({ bold: true, italic: false, unread: false }),
  update: {
    ToggledFormat: ($, { format, pressed }) => $.evolve({ [format]: pressed }),
    ToggledUnread: ($, { pressed }) => $.evolve({ unread: pressed }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.editor)).children(
          h.div.class(sx(styles.row)).children(
            Toggle(h, {
              props: { pressed: model.bold },
              onToggle: ({ pressed }) =>
                ToggleDemoMessage.ToggledFormat({ format: "bold", pressed }),
            }).children("Bold"),
            Toggle(h, {
              props: { pressed: model.italic },
              onToggle: ({ pressed }) =>
                ToggleDemoMessage.ToggledFormat({ format: "italic", pressed }),
            }).children("Italic"),
          ),
          h.p
            .class(sx(styles.sample, model.bold && styles.bold, model.italic && styles.italic))
            .children("The quick brown fox jumps over the lazy dog."),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption: "Dimmed and out of the tab order, pressed or not.",
          code: "Toggle(h, { props: { pressed: true, disabled: true } })",
        },
        canvas(h, "disabled").children(
          h.div
            .class(sx(styles.row))
            .children(
              Toggle(h, { props: { pressed: true, disabled: true } }).children("Track changes"),
              Toggle(h, { props: { pressed: false, disabled: true } }).children("Wrap lines"),
            ),
        ),
      ),
      example(
        h,
        {
          heading: "Restyled",
          caption: "A layer on the root rounds the toggle into a pill.",
          code: "Toggle.restyle({ root: styles.pill })",
        },
        canvas(h, "pill").children(
          Pill(h, {
            props: { pressed: model.unread },
            onToggle: ({ pressed }) => ToggleDemoMessage.ToggledUnread({ pressed }),
          }).children("Unread only"),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "A button that stays pressed until it is pressed again.",
  page: (h) => ToggleDemo(h, {}),
};
