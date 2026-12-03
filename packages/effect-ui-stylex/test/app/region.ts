// A page with a Select as `SelectContent` draws it: a label, a group with its heading, a
// separator and a disabled item. The render and browser tests mount it.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
} from "@kutur-kit/effect-ui-stylex/select";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const europe = [
  { value: "fra1", label: "Frankfurt" },
  { value: "cdg1", label: "Paris" },
];

const elsewhere = [
  { value: "iad1", label: "Washington, D.C." },
  { value: "hnd1", label: "Tokyo", disabled: true },
];

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const s = stylex.create({
  // Room around the control: effect/ui/kit keeps a popup off the viewport's edges, and lays a
  // list over its trigger only where the trigger is clear of them.
  page: {
    display: "grid",
    justifyItems: "start",
    gap: space.x2,
    paddingBlock: "8rem",
    paddingInline: space.x6,
  },
});

const Message = UiSchema.TaggedEnum({
  Opened: {},
  Closed: {},
  Picked: { region: Schema.String },
});

export const Region = Html.component({
  name: "Region",
  props: Schema.Struct({
    /** Whether the list shows as the page starts. */
    open: Schema.Boolean,
    /** The selected value as the page starts, or `null` for the placeholder. */
    value: Schema.NullOr(Schema.String),
    /** Whether the list opens over the trigger, as effect/ui/kit does unless told otherwise. */
    aligned: Schema.Boolean,
    disabled: Schema.optional(Schema.Boolean),
    size: Schema.optional(Schema.Literals(sizes)),
  }),
  model: Schema.Struct({ open: Schema.Boolean, region: Schema.NullOr(Schema.String) }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open, region: $.props.value }),

  update: {
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
    Picked: ($, { region }) => $.evolve({ region }),
  },

  view: (h, model) =>
    Select(h, {
      props: {
        open: model.open,
        value: model.region,
        items: [...europe, ...elsewhere],
        placeholder: "Pick a region",
        disabled: h.props.disabled,
        alignItemWithTrigger: h.props.aligned,
        sideOffset: 4,
      },
      onEmit: {
        RequestedOpen: () => Message.Opened(),
        RequestedClose: () => Message.Closed(),
        Picked: ({ value }) => Message.Picked({ region: String(value) }),
        Settled: () => undefined,
      },
      view: (select) =>
        h.main.attrs(stylex.attrs(s.page)).children(
          SelectLabel(h, select).children("Region"),
          SelectTrigger(h, select, { size: h.props.size }),
          SelectContent(h, select).children(
            SelectGroup(h, select, "europe").children(
              SelectGroupLabel(h, select, "europe").children("Europe"),
              europe.map((item) => SelectItem(h, select, item)),
            ),
            // Drawn for the eye: a listbox holds options and groups alone.
            SelectSeparator(h, select).attrs({
              role: "presentation",
              "aria-orientation": undefined,
            }),
            elsewhere.map((item) => SelectItem(h, select, item)),
          ),
        ),
    }),
});
