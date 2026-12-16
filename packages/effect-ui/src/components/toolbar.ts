import type { ButtonOptions } from "./button.ts";
// Toolbar: the elements of effect/ui/kit's Toolbar, drawn. Each takes the view's `h` and the
// parts `Toolbar` hands its view, applies its own part and returns the element: a row of buttons,
// links and inputs, one stop in the tab order, which the arrow keys move through.
import type * as Part from "@kutur-kit/strict-css/Part";
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiToolbar from "effect/ui/kit/Toolbar";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Override from "@kutur-kit/strict-css/Override";
import * as UiButton from "effect/ui/kit/Button";

import { button } from "./button.css.ts";
import { Input, type InputOptions } from "./input.ts";
import {
  type buttonPart,
  group,
  grow,
  type inputPart,
  root,
  separator,
  start,
} from "./toolbar.css.ts";

export { Toolbar } from "effect/ui/kit/Toolbar";

/** What `Toolbar`'s view gets: its parts, and its state as plain values. */
export type ToolbarParts = Component.Headless.Parts<typeof UiToolbar.Toolbar>;

/**
 * The `<div>` of the toolbar: a row that wraps, or a column when vertical. A `size` sets the size
 * of every control in it. Name it with `aria-label`.
 */
export const ToolbarRoot = <Msg>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "root" | "orientation">,
  options: Recipe.Options<typeof root, "orientation"> = {},
) =>
  Style.on(h, "div", root, {
    props: { size: options.size, orientation: toolbar.orientation },
    override: options.style,
    part: toolbar.root,
  });

/** A `<div>` around the items of the group named `value`, such as a ToggleGroup's root. */
export const ToolbarGroup = <Msg>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "group" | "orientation">,
  value: string,
  options: Recipe.Options<typeof group, "orientation"> = {},
) =>
  Style.on(h, "div", group, {
    props: { orientation: toolbar.orientation },
    override: options.style,
    part: (element) => toolbar.group({ element, value }),
  });

/** An override of a toolbar's button or link: a Button's, less the keys the toolbar sets. */
export type ToolbarButtonStyle = Part.OverrideOf<typeof buttonPart>;

/**
 * What `ToolbarButton` takes: a `Button`'s options, `ghost` unless given another variant, with an
 * override made for the toolbar's contract of it (`buttonPart`).
 */
export type ToolbarButtonOptions<Msg, R = never> = Omit<ButtonOptions<Msg, R>, "style"> & {
  readonly style?: ToolbarButtonStyle | undefined;
};

/**
 * The item `value`, as a `Button` keyed by it: ghost unless given another variant. A disabled
 * item stays in the arrow keys' order, dimmed. Chain its label on it; an icon alone wants an
 * `aria-label`.
 */
export const ToolbarButton = <Msg, R = never>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "button" | "isDisabled" | "orientation">,
  value: string,
  options: ToolbarButtonOptions<Msg, R> = {},
) => {
  const { variant, tone, size, icon, active, style, ...kit } = options;

  return Style.on(h, "button", button, {
    props: {
      variant: variant ?? "ghost",
      tone,
      size,
      icon,
      active,
      disabled: kit.props?.disabled === true || toolbar.isDisabled(value),
    },
    // A button of a column starts its label where the others do, as wide as the column.
    override: toolbar.orientation === "vertical" ? Override.compose(start, style) : style,
    part: (element) => UiButton.Button(h, { ...kit, element: toolbar.button({ element, value }) }),
  }).key(value);
};

/**
 * The item `value`, as an `<a>` drawn as a ghost button and keyed by it: chain its `href` and
 * its label on it. A link's label is text, which starts where a button's does.
 */
export const ToolbarLink = <Msg>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "link">,
  value: string,
  options: Pick<Recipe.Props<typeof button>, "tone" | "size" | "icon"> & {
    readonly style?: ToolbarButtonStyle | undefined;
  } = {},
) =>
  Style.on(h, "a", button, {
    props: {
      variant: "ghost",
      tone: options.tone,
      size: options.size,
      icon: options.icon,
      active: undefined,
      disabled: undefined,
    },
    override: Override.compose(start, options.style),
    part: (element) => toolbar.link({ element, value }),
  }).key(value);

/**
 * What `ToolbarInput` takes: an `Input`'s options, with an override of its box made for the
 * toolbar's contract of it (`inputPart`).
 */
export type ToolbarInputOptions<Msg, R = never> = Omit<InputOptions<Msg, R>, "style"> & {
  readonly style?: Part.OverrideOf<typeof inputPart> | undefined;
};

/**
 * The item `value`, as an `Input` keyed by it, which takes the room the row leaves. The arrow
 * keys move its caret first and leave it at the text's ends.
 */
export const ToolbarInput = <Msg, R = never>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "input" | "isDisabled">,
  value: string,
  options: ToolbarInputOptions<Msg, R>,
) => {
  const { part } = options;

  return Input(h, {
    ...options,
    props: {
      ...options.props,
      disabled: options.props.disabled === true || toolbar.isDisabled(value),
    },
    part: (element) =>
      toolbar.input({ element: part === undefined ? element : part(element), value }),
    style: Override.compose(grow, options.style),
  }).key(value);
};

/** A hairline between two items: as tall as their labels in a row, across a column. */
export const ToolbarSeparator = <Msg>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "separator" | "orientation">,
  options: Recipe.Options<typeof separator, "orientation"> = {},
) =>
  Style.on(h, "div", separator, {
    props: { orientation: toolbar.orientation },
    override: options.style,
    part: toolbar.separator,
  });
