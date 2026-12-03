// The Checkbox page: a box with its label and caption, a box that stands for several, its states
// and its sizes.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { Checkbox, CheckboxRoot } from "@kutur-kit/effect-ui-stylex/checkbox";
import { sizes as sized } from "@kutur-kit/effect-ui-stylex/looks";
import { box, size as measure, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { captionOf, choiceRow } from "../choices.ts";
import { pageHeader, section, stack } from "../kit.ts";

const Draft = Schema.Literals(["Spring notes", "Second stanza", "Untitled"]);

type Draft = typeof Draft.Type;

const sizes = [
  { size: "sm", label: "Small, a 16px mark" },
  { size: "md", label: "Medium, an 18px mark" },
  { size: "lg", label: "Large, a 20px mark" },
] as const satisfies ReadonlyArray<Readonly<{ size: Size; label: string }>>;

const s = stylex.create({
  column: { display: "grid", inlineSize: "100%", maxInlineSize: "22rem" },
  // The drafts under the box that ticks them all: their boxes under its label.
  nested: {
    display: "grid",
    paddingInlineStart: `calc(${measure.icon} + ${space.gap})`,
    lineHeight: box.line,
  },
});

const CheckboxPageMessage = UiSchema.TaggedEnum({
  ToggledTerms: { checked: Schema.Boolean },
  ToggledDraft: { draft: Draft, checked: Schema.Boolean },
  ToggledEveryDraft: { checked: Schema.Boolean },
  ToggledSize: { size: Schema.Literals(["sm", "md", "lg"]), checked: Schema.Boolean },
});

type Message = typeof CheckboxPageMessage.Type;

type Ticked = Readonly<{
  checked: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
}>;

/** Checkbox's page. */
export const CheckboxPage = Html.component({
  name: "CheckboxPage",
  model: Schema.Struct({
    terms: Schema.Boolean,
    drafts: Schema.Array(Draft),
    sized: Schema.Array(Schema.String),
  }),
  message: CheckboxPageMessage,
}).make({
  init: () => ({ terms: false, drafts: ["Spring notes"], sized: ["md"] }),

  update: {
    ToggledTerms: ($, { checked }) => $.evolve({ terms: checked }),
    ToggledDraft: ($, { draft, checked }) =>
      $.evolve({
        drafts: (drafts) =>
          Draft.literals.filter((name) => (name === draft ? checked : drafts.includes(name))),
      }),
    ToggledEveryDraft: ($, { checked }) => $.evolve({ drafts: checked ? Draft.literals : [] }),
    ToggledSize: ($, { size, checked }) =>
      $.evolve({
        sized: (all) => (checked ? [...all, size] : all.filter((name) => name !== size)),
      }),
  },

  view: (h, model) => {
    // A checkbox named by the label beside it.
    const labelled = (
      id: string,
      label: string,
      props: Ticked,
      onToggle?: (checked: boolean) => Message,
      size?: Size,
    ) =>
      Checkbox(h, {
        key: id,
        props: { id, ...props },
        onEmit: { Toggled: ({ checked }) => onToggle?.(checked) },
        view: (checkbox) =>
          h.div
            .key(id)
            .attrs(stylex.attrs(size !== undefined && sized[size]))
            .children(choiceRow(h, { id, mark: CheckboxRoot(h, checkbox), label })),
      });

    const every = model.drafts.length === Draft.literals.length;

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/checkbox",
        title: "Checkbox",
        lead: "effect/ui/kit's Checkbox, drawn: a box the size of the line beside it, in the cap of a row as tall as a control, so a column of them lines up with the fields and buttons around it.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A box and its label",
          caption:
            "A field's fill in a hairline at 3:1, filled with the accent once ticked, and the tick wipes in. The label beside it names it and a click on the label ticks it.",
          code: "Checkbox(h, { props: { id, checked }, onEmit, view: (checkbox) => CheckboxRoot(h, checkbox) })",
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          Checkbox(h, {
            key: "terms",
            props: { id: "terms", checked: model.terms },
            onEmit: { Toggled: ({ checked }) => CheckboxPageMessage.ToggledTerms({ checked }) },
            view: (checkbox) =>
              choiceRow(h, {
                id: "terms",
                mark: CheckboxRoot(h, checkbox).attr("aria-describedby", captionOf("terms")),
                label: "I accept the terms",
                caption: "You can read them again in your settings.",
              }),
          }),
        ),
      ),

      section(
        h,
        {
          id: "indeterminate",
          heading: "Indeterminate",
          caption:
            "Neither ticked nor unticked: a dash stands for some of the drafts. A press ticks them all.",
          code: "Checkbox(h, { props: { checked, indeterminate: true }, onEmit, view })",
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          labelled(
            "every",
            "Every draft",
            { checked: every, indeterminate: model.drafts.length > 0 && !every },
            (checked) => CheckboxPageMessage.ToggledEveryDraft({ checked }),
          ),
          h.div
            .attrs(stylex.attrs(s.nested))
            .children(
              Draft.literals.map((draft) =>
                labelled(
                  `draft-${Draft.literals.indexOf(draft)}`,
                  draft,
                  { checked: model.drafts.includes(draft) },
                  (checked) => CheckboxPageMessage.ToggledDraft({ draft, checked }),
                ),
              ),
            ),
        ),
      ),

      section(
        h,
        {
          id: "states",
          heading: "Disabled, read-only and invalid",
          caption:
            "A disabled box is dimmed and takes no press. A read-only one keeps its look and its place in the tab order. An invalid one takes the danger color on its edge and its focus ring.",
          code: "CheckboxRoot(h, checkbox, { invalid: true })",
        },
        h.div.attrs(stylex.attrs(s.column)).children(
          labelled("keep", "Keep a copy, set by your organisation", {
            checked: true,
            disabled: true,
          }),
          labelled("share", "Share with reviewers, off for this plan", {
            checked: false,
            readOnly: true,
          }),
          Checkbox(h, {
            key: "consent",
            props: { id: "consent", checked: false, required: true },
            view: (checkbox) =>
              choiceRow(h, {
                id: "consent",
                mark: CheckboxRoot(h, checkbox, { invalid: true }).attrs({
                  "aria-invalid": "true",
                  "aria-describedby": captionOf("consent"),
                }),
                label: "Allow us to store your answers",
                caption: "We need it to send the form.",
              }),
          }),
        ),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "The box is the line of its label at every size, in a row as tall as a control of that size. Put the size on what holds the row.",
          code: "h.div.attrs(stylex.attrs(sizes.lg)).children(choiceRow)",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(
            sizes.map(({ size, label }) =>
              labelled(
                `size-${size}`,
                label,
                { checked: model.sized.includes(size) },
                (checked) => CheckboxPageMessage.ToggledSize({ size, checked }),
                size,
              ),
            ),
          ),
      ),
    );
  },
});
