// The OTPField page: a one-time code, one character to a slot, in two groups of three, and its
// invalid, read-only and disabled states.

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import { OTPField, OTPFieldInput, OTPFieldRoot } from "@kutur-kit/effect-ui-stylex/otp-field";
import { color, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Redacted, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";

const s = stylex.create({
  // Between the two groups of three: a short rule in the muted color, which reads as a dash.
  dash: {
    flexShrink: 0,
    inlineSize: space.x2,
    blockSize: 1,
    backgroundColor: color.fgMuted,
  },
  group: { display: "flex", gap: space.gap },
  states: {
    display: "grid",
    gridTemplateColumns: {
      default: "repeat(3, minmax(0, 1fr))",
      "@media (max-width: 56rem)": "minmax(0, 1fr)",
    },
    gap: space.x6,
    alignItems: "start",
    inlineSize: "100%",
  },
});

const Status = Schema.Literals(["entering", "complete", "rejected"]);

const Message = UiSchema.TaggedEnum({
  Updated: { value: Schema.Redacted(Schema.String) },
  Completed: {},
  Rejected: {},
});

type Options<Msg> = Readonly<{
  id: string;
  label: string;
  value: Redacted.Redacted<string>;
  length: number;
  /** Where a dash stands between two slots. */
  split?: number;
  caption?: string;
  error?: string;
  invalid?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  onEmit?: Parameters<typeof OTPField<Msg>>[1]["onEmit"];
}>;

// The slots' indexes, in groups split at `split`.
const groupsOf = (length: number, split = length) => {
  const indexes = Array.from({ length }, (_, index) => index);

  return [indexes.slice(0, split), indexes.slice(split)].filter((group) => group.length > 0);
};

const ignored = { Updated: () => undefined, Completed: () => undefined, Rejected: () => undefined };

// A labelled code in a Field: the field and the code share an id, so the label's `for` is the
// first slot's, and each slot is named by the label and its place.
const code = <Msg>(h: Html.H<Msg>, options: Options<Msg>) =>
  Field(h, {
    key: options.id,
    props: {
      id: options.id,
      invalid: options.invalid,
      disabled: options.disabled,
      described: options.caption !== undefined,
    },
    view: (field) =>
      FieldRoot(h, field).children(
        // Named on the server: the field would otherwise find its label once mounted, and the
        // page would change under hydration.
        FieldLabel(h, field).id(`${options.id}-label`).children(options.label),
        OTPField(h, {
          props: {
            id: options.id,
            value: options.value,
            length: options.length,
            name: options.id,
            readOnly: options.readOnly,
            disabled: field.disabled,
          },
          onEmit: options.onEmit ?? ignored,
          view: (otpField) =>
            OTPFieldRoot(h, otpField)
              .attr("aria-labelledby", `${options.id}-label`)
              .children(
                // Each group of slots on one line, so a narrow page wraps the code between them.
                groupsOf(otpField.length, options.split).flatMap((indexes, group) => [
                  group > 0 &&
                    h.span
                      .key(`dash-${group}`)
                      .attrs({ "aria-hidden": "true", ...stylex.attrs(s.dash) }),
                  h.span
                    .key(`group-${group}`)
                    .attrs(stylex.attrs(s.group))
                    .children(
                      indexes.map((index) =>
                        OTPFieldInput(h, otpField, index, {
                          invalid: field.invalid && !field.disabled,
                        }),
                      ),
                    ),
                ]),
              ),
        }),
        options.caption !== undefined && FieldDescription(h, field).children(options.caption),
        options.error !== undefined && FieldError(h, field)?.children(options.error),
      ),
  });

// The code a user types, in a component of its own. Effect UI keeps a Model that holds a
// Schema.Redacted out of the server's page state, so the browser starts this one from `init`, and
// the page around it hydrates as every other.
const Verification = Html.component({
  name: "Verification",
  model: Schema.Struct({ code: Schema.Redacted(Schema.String), status: Status }),
  message: Message,
}).make({
  init: () => ({ code: Redacted.make(""), status: "entering" as const }),

  update: {
    Updated: ($, { value }) => $.evolve({ code: value, status: "entering" as const }),
    Completed: ($) => $.evolve({ status: "complete" as const }),
    Rejected: ($) => $.evolve({ status: "rejected" as const }),
  },

  view: (h, model) =>
    code(h, {
      id: "verification",
      label: "Verification code",
      value: model.code,
      length: 6,
      split: 3,
      caption: {
        complete: "Code entered.",
        rejected: "Digits only.",
        entering: `${Redacted.value(model.code).length} of 6 digits.`,
      }[model.status],
      onEmit: {
        Updated: ({ value }) => Message.Updated({ value }),
        Completed: () => Message.Completed(),
        Rejected: () => Message.Rejected(),
      },
    }),
});

/** OTPField's page. */
export const OTPFieldPage = Html.component({
  name: "OTPFieldPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,

  view: (h) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/otp-field",
        title: "OTPField",
        lead: "The elements of effect/ui/kit's OTPField, drawn: a one-time code, one character to a slot. Each slot is a field's box as wide as it is tall, with the field's edge and ring, and its digit in the middle.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "A verification code",
          caption:
            "Typing fills a slot and moves to the next; a pasted code fills them all. Backspace goes back. On a narrow page the slots shrink before they wrap.",
          code: 'FieldLabel(h, field).id("code-label"), OTPFieldRoot(h, otpField).attr("aria-labelledby", "code-label").children(…slots)',
        },
        Verification(h, {}),
      ),

      section(
        h,
        {
          id: "states",
          heading: "States",
          caption:
            "An invalid code takes the danger edge on every slot. A read-only code keeps focus and the arrow keys; a disabled one dims and takes no focus.",
          code: "OTPField(h, { props: { value, length: 4, readOnly: true }, onEmit, view })",
        },
        h.div.attrs(stylex.attrs(s.states)).children(
          code(h, {
            id: "expired",
            label: "Expired code",
            value: Redacted.make("4821"),
            length: 4,
            invalid: true,
            error: "This code has expired.",
          }),
          code(h, {
            id: "backup",
            label: "Backup code",
            value: Redacted.make("4821"),
            length: 4,
            readOnly: true,
          }),
          code(h, {
            id: "used",
            label: "Used code",
            value: Redacted.make("4821"),
            length: 4,
            disabled: true,
          }),
        ),
      ),
    ),
});
