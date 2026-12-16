// Toast: the elements of effect/ui/kit's ToastProvider, drawn. The pointer or the keyboard on
// the stack, or a finger's tap on it, spreads the toasts into a column, which effect/ui/kit
// reports as `expanded` and which also holds their timers.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiToast from "effect/ui/kit/Toast";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { Cross } from "../design/icons.ts";
import { Button } from "./button.ts";
import { action, close, content, description, root, title, viewport } from "./toast.css.ts";

// The component itself is effect/ui/kit's: send `RequestedAdd`, `RequestedUpdate` and
// `RequestedClose` to it from any `update` below it.
export { ToastData, ToastProvider } from "effect/ui/kit/Toast";

export type { ToastItem } from "effect/ui/kit/Toast";

/** What `ToastProvider`'s view gets: its parts, the toasts, and whether the stack is spread. */
export type ToastParts = Component.Headless.Parts<typeof UiToast.ToastProvider>;

/**
 * The region the toasts lie in, in the corner at the end of the page's last line. It takes the
 * front toast's height, so F6, which focuses it, rings that toast.
 */
export const ToastViewport = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "viewport">,
  options: Recipe.Options<typeof viewport> = {},
) => Style.on(h, "div", viewport, { override: options.style, part: stack.viewport });

/**
 * One toast: a raised surface, as a popup's. It rises into its place and leaves faster, follows
 * the stack as it spreads and gathers, and takes Tab and Escape.
 */
export const ToastRoot = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "root" | "expanded">,
  toast: UiToast.ToastItem,
  options: Recipe.Options<typeof root, "expanded" | "away" | "limited"> = {},
) =>
  Style.on(h, "div", root, {
    props: {
      expanded: stack.expanded,
      away: toast.transitionStatus !== undefined,
      limited: toast.limited,
    },
    override: options.style,
    part: (element) => stack.root({ element, toast }),
  });

/** What a toast holds: its title over its description, and its buttons at the end. */
export const ToastContent = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "content" | "expanded">,
  toast: UiToast.ToastItem,
  options: Recipe.Options<typeof content, "expanded"> = {},
) =>
  Style.on(h, "div", content, {
    props: { expanded: stack.expanded },
    override: options.style,
    part: (element) => stack.content({ element, toast }),
  });

/** The toast's title, in the danger color where its `type` is `"error"`. */
export const ToastTitle = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "title">,
  toast: UiToast.ToastItem,
  options: Recipe.Options<typeof title, "error"> = {},
) =>
  Style.on(h, "div", title, {
    props: { error: toast.type === "error" },
    override: options.style,
    part: (element) => stack.title({ element, toast }),
  });

/** The toast's description, under its title: quiet by weight and color. */
export const ToastDescription = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "description">,
  toast: UiToast.ToastItem,
  options: Recipe.Options<typeof description> = {},
) =>
  Style.on(h, "div", description, {
    override: options.style,
    part: (element) => stack.description({ element, toast }),
  });

/** A small button for the toast's own action, as "Undo". Chain its label on it. */
export const ToastAction = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "action">,
  toast: UiToast.ToastItem,
  options: { readonly onPress?: Msg | undefined } = {},
) =>
  stack.action({
    element: Button(h, {
      size: "sm",
      onPress: options.onPress,
      style: toast.description === undefined ? action.line : action.tall,
    }),
    toast,
  });

/** A quiet small button with a cross, at the toast's end, named `label`. */
export const ToastClose = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "close">,
  toast: UiToast.ToastItem,
  options: { readonly label?: string | undefined } = {},
) =>
  stack
    .close({
      element: Button(h, {
        variant: "ghost",
        size: "sm",
        icon: "only",
        style: toast.description === undefined ? close.line : close.tall,
      }),
      toast,
    })
    .attr("aria-label", options.label ?? "Dismiss")
    .children(Cross(h));
