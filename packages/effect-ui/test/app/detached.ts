// A page whose one button is a detached trigger and is disabled by its own press, while what the
// popup shows is on its way: what the README's "A button that waits" says of such triggers, and
// what it warns about. The browser tests mount it.

import { Button } from "@kutur-kit/ui/button";
import { DialogTrigger } from "@kutur-kit/ui/dialog";
import { MenuTrigger } from "@kutur-kit/ui/menu";
import { Popover, PopoverTrigger } from "@kutur-kit/ui/popover";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const Message = UiSchema.TaggedEnum({ Asked: {} });

export const Detached = Html.component({
  name: "Detached",
  props: Schema.Struct({
    of: Schema.Literals(["DialogTrigger", "MenuTrigger", "PopoverTrigger"]),
    /** Whether the trigger keeps its `onPress` while the button waits. A `PopoverTrigger` has none. */
    keepsPress: Schema.optional(Schema.Boolean),
    /** Whether the trigger's own `disabled` is set meanwhile. A `DialogTrigger` has none. */
    disabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ asked: Schema.Int }),
  message: Message,
}).make({
  init: () => ({ asked: 0 }),

  // Counts every request, so that one a waiting trigger lets through shows.
  update: { Asked: ($) => $.evolve({ asked: (asked) => asked + 1 }) },

  view: (h, model) => {
    const loading = model.asked > 0;
    const pair = { disabled: loading, focusableWhenDisabled: true };
    const onPress = loading && h.props.keepsPress !== true ? undefined : Message.Asked();
    const disabled = loading && h.props.disabled === true;

    const drawn = {
      DialogTrigger: () =>
        Button(h, {
          props: pair,
          part: (element) => DialogTrigger(h, { element, props: { open: false }, onPress }),
        }),
      MenuTrigger: () =>
        Button(h, {
          props: pair,
          part: (element) =>
            MenuTrigger(h, {
              element,
              props: { open: false, popupId: "actions", disabled },
              onPress,
            }),
        }),
      PopoverTrigger: () =>
        Button(h, {
          props: pair,
          part: (element) =>
            PopoverTrigger(h, { element, props: { open: false, popupId: "details", disabled } }),
        }),
    };

    return h.main.children(
      drawn[h.props.of]().children("Open"),
      h.output.children(`Asked ${model.asked}`),
      // The popover that hears the presses of a `PopoverTrigger`.
      Popover(h, {
        props: { id: "details", open: false },
        onEmit: {
          RequestedOpen: () => Message.Asked(),
          RequestedClose: () => undefined,
          Settled: () => undefined,
        },
        view: () => h.span,
      }),
    );
  },
});
