// The Input page: the field's box, an icon and a clear button in its caps, its sizes and its
// states.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Input, InputClear } from "@kutur-kit/effect-ui-stylex/input";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { At, Globe, Lock, Search, User, pageHeader, section, stack } from "../kit.ts";

const sizes = [
  { size: "sm", label: "Small" },
  { size: "md", label: "Medium" },
  { size: "lg", label: "Large" },
] as const satisfies ReadonlyArray<Readonly<{ size: Size; label: string }>>;

const Name = Schema.Literals(["demo", "plain", "leading", "both", "sm", "md", "lg", "still"]);

type Name = typeof Name.Type;

const s = stylex.create({
  narrow: { inlineSize: "100%", maxInlineSize: "20rem" },
  column: {
    display: "grid",
    gap: space.x4,
    inlineSize: "100%",
    maxInlineSize: "20rem",
  },
  columns: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(3, minmax(0, 1fr))",
      "@media (max-width: 48rem)": "minmax(0, 1fr)",
    },
    gap: space.x4,
    // Controls of three heights stand on one line, each label right over its own.
    alignItems: "end",
    inlineSize: "100%",
  },
  // A field and the button beside it, which stays where it is as the clear button comes and goes.
  toolbar: {
    display: "flex",
    gap: space.x2,
    alignItems: "center",
    inlineSize: "100%",
    maxInlineSize: "24rem",
  },
});

const InputPageMessage = UiSchema.TaggedEnum({
  Typed: { name: Name, value: Schema.String },
  Cleared: { name: Name },
});

type Message = typeof InputPageMessage.Type;

/** Input's page. */
export const InputPage = Html.component({
  name: "InputPage",
  model: Schema.Struct({ values: Schema.Record(Schema.String, Schema.String) }),
  message: InputPageMessage,
}).make({
  init: () => ({ values: { demo: "", both: "engine.example.com", still: "Lovelace" } }),

  update: {
    Typed: ($, { name, value }) => $.evolve({ values: (values) => ({ ...values, [name]: value }) }),
    Cleared: ($, { name }) => $.evolve({ values: (values) => ({ ...values, [name]: "" }) }),
  },

  view: (h, model) => {
    // What every input of the page passes: its value, and the message an edit sends.
    const held = (name: Name) => ({
      props: { value: model.values[name] ?? "" },
      onUpdate: ({ value }: Readonly<{ value: string }>): Message =>
        InputPageMessage.Typed({ name, value }),
    });

    // Always drawn, and hidden while there is nothing to clear, so the text keeps its room.
    const clear = (name: Name, label: string) =>
      InputClear(h, {
        label,
        hidden: (model.values[name] ?? "") === "",
        onPress: InputPageMessage.Cleared({ name }),
      });

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/input",
        title: "Input",
        lead: "effect/ui/kit's Input, drawn: a field whose edge is a hairline of shadow, with room in each cap for an icon or a button that is concentric with its corner.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A field",
          caption:
            "Call it as you would Input. It returns the input, so chain its name, type and placeholder on it, and fills its container.",
          code: 'Input(h, { props: { value }, onUpdate, leading: Search(h) }).attr("type", "search")',
        },
        Input(h, {
          ...held("demo"),
          leading: Search(h),
          trailing: clear("demo", "Clear the search"),
          style: s.narrow,
        }).attrs({
          type: "search",
          "aria-label": "Search projects",
          placeholder: "Search projects",
        }),
      ),

      section(
        h,
        {
          id: "adornments",
          heading: "In the caps",
          caption:
            "An icon's box is the line of the text. It sits as far from the field's end as from its top and bottom, and the text starts a gap behind it. A press on an icon lands in the field.",
          code: "Input(h, { props, leading: At(h), trailing: InputClear(h, { hidden, onPress }) })",
        },
        h.div.attrs(stylex.attrs(s.columns)).children(
          Input(h, held("plain")).attrs({ "aria-label": "Name", placeholder: "No adornment" }),
          Input(h, { ...held("leading"), leading: User(h) }).attrs({
            "aria-label": "User name",
            placeholder: "A leading icon",
          }),
          Input(h, {
            ...held("both"),
            leading: Globe(h),
            trailing: clear("both", "Clear the domain"),
          }).attrs({ "aria-label": "Domain", placeholder: "An icon and a button" }),
        ),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "24, 32 and 38 pixels tall at the package's density, with a line of 16, 18 and 20. The cap follows: half of what the height leaves around the line. Under a finger every size is at least 44 tall and its text at least 16px.",
          code: 'Input(h, { size: "lg", props, leading: At(h) })',
        },
        h.div.attrs(stylex.attrs(s.columns)).children(
          sizes.map(({ size, label }) =>
            Input(h, {
              ...held(size),
              element: h.input.key(size),
              size,
              leading: At(h),
            }).attrs({ type: "email", "aria-label": `${label} email`, placeholder: label }),
          ),
        ),
      ),

      section(
        h,
        {
          id: "states",
          heading: "States",
          caption:
            "A placeholder is as quiet as 4.5:1 allows. Invalid turns the edge and the focus ring to the danger color. Disabled dims the field and takes the pointer from it.",
          code: "Input(h, { props: { value, disabled: true }, invalid })",
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          Input(h, { props: { value: "" }, leading: User(h) }).attrs({
            "aria-label": "Empty",
            placeholder: "Empty",
          }),
          Input(h, { props: { value: "Ada Lovelace" }, leading: User(h) }).attrs({
            "aria-label": "Filled",
            readonly: "",
          }),
          Input(h, { props: { value: "ada@example" }, invalid: true, leading: At(h) }).attrs({
            "aria-label": "Invalid",
            "aria-invalid": "true",
            readonly: "",
          }),
          Input(h, { props: { value: "Locked", disabled: true }, leading: Lock(h) }).attr(
            "aria-label",
            "Disabled",
          ),
        ),
      ),

      section(
        h,
        {
          id: "still",
          heading: "It keeps its size",
          caption:
            "The clear button lies over the end cap, in room the field always keeps. Type and clear: the field, its text and the button beside it stay where they are.",
          code: 'InputClear(h, { hidden: value === "", onPress: Message.Cleared() })',
        },
        h.div.attrs(stylex.attrs(s.toolbar)).children(
          Input(h, {
            ...held("still"),
            leading: Search(h),
            trailing: clear("still", "Clear the filter"),
          }).attrs({ "aria-label": "Filter members", placeholder: "Filter members" }),
          Button(h, { variant: "solid" }).children("Invite"),
        ),
      ),
    );
  },
});
