// Toolbar: the elements of effect/ui/kit's Toolbar, drawn. Each takes the view's `h` and the
// parts `Toolbar` hands its view, applies its own part and returns the builder: a row of buttons,
// links and inputs, one stop in the tab order, which the arrow keys move through.

import type { Size } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type { ButtonLook } from "./button.ts";
import type { InputOptions } from "./input.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Toolbar from "effect/ui/kit/Toolbar";

import * as stylex from "@stylexjs/stylex";

import { control, rule, sizes } from "../design/looks.ts";
import { box, size, space } from "../design/tokens.stylex.ts";
import { Button, buttonStyles } from "./button.ts";
import { Input } from "./input.ts";

export { Toolbar } from "effect/ui/kit/Toolbar";

/** What `Toolbar`'s view gets: its parts, and its state as plain values. */
export type ToolbarParts = Component.Headless.Parts<typeof Toolbar.Toolbar>;

const s = stylex.create({
  // A row of controls, 4px apart, that wraps rather than overflow a narrow page. It holds their
  // line, so a separator in it is as tall as their labels.
  root: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.x1,
    fontSize: box.font,
    lineHeight: box.line,
  },
  column: { flexDirection: "column", flexWrap: "nowrap", alignItems: "stretch" },
  // A button of a column starts its label where the others do, as wide as the column.
  start: { justifyContent: "flex-start" },
  group: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x1 },
  // A link's label is text, which keeps the text's color, and starts where a button's does.
  link: { justifyContent: "flex-start" },
  // An input as wide as the toolbar leaves it, at least ten characters.
  input: { flexGrow: 1, flexBasis: "10rem", minInlineSize: 0 },
  // Between two controls of a row: as tall as their labels, and the gap off each.
  across: { alignSelf: "center", blockSize: size.icon, marginInline: space.x1 },
  // Between two controls of a column: as wide as the column.
  down: { marginBlock: space.x1 },
});

/**
 * The `<div>` of the toolbar: a row that wraps, or a column when vertical. A `size` sets the size
 * of every control in it. Name it with `aria-label`.
 */
export const ToolbarRoot = <Msg>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "root" | "orientation">,
  options: Styled & Readonly<{ size?: Size | undefined }> = {},
) =>
  toolbar.root(
    h.div.attrs(
      stylex.attrs(
        options.size !== undefined && sizes[options.size],
        s.root,
        toolbar.orientation === "vertical" && s.column,
        options.style,
      ),
    ),
  );

/** A `<div>` around the items of the group named `value`, such as a ToggleGroup's root. */
export const ToolbarGroup = <Msg>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "group" | "orientation">,
  value: string,
  options: Styled = {},
) =>
  toolbar.group({
    element: h.div.attrs(
      stylex.attrs(s.group, toolbar.orientation === "vertical" && s.column, options.style),
    ),
    value,
  });

/** What `ToolbarButton` takes: a `Button`'s options, `ghost` unless given another variant. */
export type ToolbarButtonOptions<Msg, R = never> = Parameters<typeof Button<Msg, R>>[1];

/**
 * The item `value`, as a `Button`: ghost unless given another variant. A disabled item stays in
 * the arrow keys' order, dimmed. Chain its label on it; an icon alone wants an `aria-label`.
 */
export const ToolbarButton = <Msg, R = never>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "button" | "isDisabled" | "orientation">,
  value: string,
  options: ToolbarButtonOptions<Msg, R> = {},
) =>
  Button(h, {
    ...options,
    variant: options.variant ?? "ghost",
    element: toolbar.button({ element: options.element ?? h.button.key(value), value }),
    style: [
      toolbar.orientation === "vertical" && s.start,
      toolbar.isDisabled(value) && control.disabled,
      options.style,
    ],
  });

/**
 * The item `value`, as an `<a>` drawn as a ghost button: chain its `href` and its label on it.
 */
export const ToolbarLink = <Msg>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "link">,
  value: string,
  options: Styled<Not<"boxShadow">> & Pick<ButtonLook, "size" | "tone" | "icon"> = {},
) =>
  toolbar.link({
    element: h.a.key(value).attrs(
      stylex.attrs(
        buttonStyles({
          variant: "ghost",
          tone: options.tone,
          size: options.size,
          icon: options.icon,
        }),
        s.link,
        options.style,
      ),
    ),
    value,
  });

/**
 * The item `value`, as an `Input`, which takes the room the row leaves. The arrow keys move its
 * caret first and leave it at the text's ends.
 */
export const ToolbarInput = <Msg, R = never>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "input" | "isDisabled">,
  value: string,
  options: InputOptions<Msg, R>,
) =>
  Input(h, {
    ...options,
    props: {
      ...options.props,
      disabled: options.props.disabled === true || toolbar.isDisabled(value),
    },
    element: toolbar.input({ element: options.element ?? h.input.key(value), value }),
    style: [s.input, options.style],
  });

/** A hairline between two items: as tall as their labels in a row, across a column. */
export const ToolbarSeparator = <Msg>(
  h: Html.H<Msg>,
  toolbar: Pick<ToolbarParts, "separator" | "orientation">,
  options: Styled = {},
) =>
  toolbar.separator(
    h.div.attrs(
      stylex.attrs(
        rule.line,
        toolbar.orientation === "vertical" ? [rule.horizontal, s.down] : [rule.vertical, s.across],
        options.style,
      ),
    ),
  );
