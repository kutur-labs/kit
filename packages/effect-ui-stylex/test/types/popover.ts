// A Popover with a PopoverTrigger beside it, as an app writes them: compiles only while
// `PopoverStyle.styled` keeps `Popover`'s call shape and each part's own, and
// `PopoverStyle.styledTrigger` keeps `PopoverTrigger`'s.
import { UiSchema } from "@effect/ui";
import { Popover, PopoverTrigger } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Story } from "@effect/ui/testing";
import { PopoverStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  button: { paddingInline: 16 },
  pressed: { fontWeight: 700 },
  dimmed: { opacity: 0.5 },
  positioner: { zIndex: 10 },
  hidden: { visibility: "hidden" },
  popup: {
    padding: 16,
    maxInlineSize: "var(--available-width)",
    transformOrigin: "var(--transform-origin)",
    transitionProperty: "opacity, scale",
    transitionDuration: "150ms",
  },
  faded: { opacity: 0, scale: "0.95" },
  instant: { transitionDuration: "0s" },
  arrow: { inlineSize: 12, blockSize: 6 },
  title: { fontSize: 16 },
});

// The arrow's inset across the popup's edge, by the side the popup is on.
const arrows = stylex.create({
  bottom: { bottom: "100%" },
  top: { top: "100%", rotate: "180deg" },
  left: { left: "100%", rotate: "90deg" },
  right: { right: "100%", rotate: "-90deg" },
  "inline-start": { insetInlineStart: "100%" },
  "inline-end": { insetInlineEnd: "100%" },
});

const look = {
  trigger: (state) => [
    styles.button,
    state.pressed && styles.pressed,
    state.disabled && styles.dimmed,
  ],
  positioner: (state) => [styles.positioner, state.anchorHidden && styles.hidden],
  popup: (state) => [
    styles.popup,
    state.transitionStatus !== null && styles.faded,
    state.instant !== null && styles.instant,
  ],
  arrow: (state) => [styles.arrow, arrows[state.side]],
  title: styles.title,
  close: styles.button,
} satisfies PopoverStyle.Styles;

const Inbox = PopoverStyle.styled(Popover, look);

// The detached trigger takes the same styles object and reads its `trigger`.
const Bell = PopoverStyle.styledTrigger(PopoverTrigger, look);

// What `PopoverTrigger` is assignable to, the styled one is too.
export const sameCall: typeof PopoverTrigger = Bell;

// Two cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const PageMessage = UiSchema.TaggedEnum({
  RequestedOpen: { triggerId: Schema.NullOr(Schema.String) },
  RequestedClose: {},
});

export const Page = Html.component({
  name: "Page",
  model: Schema.Struct({ open: Schema.Boolean, triggerId: Schema.NullOr(Schema.String) }),
  message: PageMessage,
}).make({
  init: () => ({ open: false, triggerId: null }),
  update: {
    RequestedOpen: ($, { triggerId }) => $.evolve({ open: true, triggerId }),
    RequestedClose: ($) => $.evolve({ open: false }),
  },
  view: (h, model) =>
    h.div(
      h.header(
        Bell(h, {
          props: { open: model.open && model.triggerId === "bell", popupId: "inbox" },
          element: h.button.attr("id", "bell"),
        })
          .class("bell")
          .children("Notifications"),
      ),
      Inbox(h, {
        props: { open: model.open, triggerId: model.triggerId, id: "inbox", sideOffset: 8 },
        onEmit: {
          RequestedOpen: ({ triggerId }) => PageMessage.RequestedOpen({ triggerId }),
          RequestedClose: () => PageMessage.RequestedClose(),
          Settled: () => undefined,
        },
        view: (popover) =>
          h.div(
            // The trigger's options pass through, and its result still chains.
            popover
              .trigger({ element: h.button, openOnHover: true, delay: 200 })
              .class("inline")
              .children("Inbox"),
            // The optional parts stay optional, and the parts this package passes through stay.
            popover
              .portal(h.dialog)
              ?.children(
                popover.backdrop(h.div),
                popover
                  .positioner(h.div)
                  .children(
                    popover
                      .popup(h.div)
                      .children(
                        popover.arrow(h.div),
                        popover
                          .viewport(h.div)
                          .children(
                            popover.title(h.h2).children("Notifications"),
                            popover.description(h.p).children("You are all caught up."),
                            popover.close(popover.initialFocus(h.button)).children("Close"),
                            popover.side,
                          ),
                      ),
                  ),
              ),
          ),
      }),
    ),
});

// `Popover` itself still names the component where a test or an `update` needs it.
export const { open } = Story.parts(Popover, {
  model: Popover.init({ open: true }).model,
  props: { open: true },
});
