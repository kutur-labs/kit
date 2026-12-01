// Every compile-time guarantee the package claims, as a mistake that must not compile. Each
// `@ts-expect-error` fails the typecheck if its line starts compiling. The `ok` lines beside them
// are the same call written correctly.
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";

import * as stylex from "@stylexjs/stylex";

import { Button } from "../../src/button.ts";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "../../src/dialog.ts";
import {
  SelectContent,
  SelectItem,
  SelectPositioner,
  SelectTrigger,
  type Select,
} from "../../src/select.ts";
import { color, palette, tone } from "../../src/tokens.stylex.ts";
import { brand } from "../app/theme.ts";

declare const h: Html.H<never>;

declare const dialog: Component.Headless.Parts<typeof Dialog>;

declare const select: Component.Headless.Parts<typeof Select>;

// A Dialog whose parts lack a member the package reads, as another commit's might.
declare const older: Omit<Component.Headless.Parts<typeof Dialog>, "transitionStatus">;

const s = stylex.create({
  red: { color: "red" },
  wide: { inlineSize: "100%" },
  padded: { paddingInline: 0, paddingBlock: 0 },
  shorthand: { padding: 0 },
  pinned: { top: 0 },
  fixed: { position: "fixed" },
  shown: { display: "block" },
  scrolls: { overflow: "hidden" },
  flush: { paddingInline: 0 },
  flushEnd: { paddingInlineEnd: 0 },
  dim: { backgroundColor: color.scrim, opacity: 0.8 },
  hover: {
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, "@media (hover: hover)": color.bgHover },
    },
  },
  violet: { [tone.base]: "violet", [tone.on]: "white" },
  width: (inlineSize: number) => ({ inlineSize }),
});

// 1. Variants, tones and sizes are closed unions.

// @ts-expect-error -- no variant has this name
export const e1 = Button(h, { variant: "primary" });

// @ts-expect-error -- no tone has this name
export const e2 = Button(h, { tone: "warning" });

// @ts-expect-error -- no size has this name
export const e3 = SelectTrigger(h, select, { size: "xl" });

// @ts-expect-error -- no width has this name
export const e4 = DialogPopup(h, dialog, { width: "xl" });

// @ts-expect-error -- a misspelt option
export const e5 = Button(h, { varient: "solid" });

// 2. `style` takes compiled StyleX styles only: no class string, no raw object.

// @ts-expect-error -- a class string is no style
export const e6 = Button(h, { style: "rounded px-3" });

// @ts-expect-error -- an object stylex.create did not compile
export const e7 = Button(h, { style: { color: "red" } });

// 3. `style` takes no shorthand of shorthands, which a look's longhand would beat in silence.

// @ts-expect-error -- padding is of StyleX's lowest rank
export const e8 = Button(h, { style: s.shorthand });

// @ts-expect-error -- as above, in a list
export const e9 = DialogPopup(h, dialog, { style: [s.wide, s.shorthand] });

export const ok9 = DialogPopup(h, dialog, { style: [s.wide, s.padded] });

// 4. An element whose look sets one side excludes the level above it.

// @ts-expect-error -- the header's look sets paddingInlineEnd
export const e10 = DialogHeader(h, { style: s.flush });

export const ok10 = DialogHeader(h, { style: s.flushEnd });

// 5. Properties @effect/ui-kit writes inline, or needs unset, are excluded per element.

// @ts-expect-error -- the positioner's place is written inline
export const e11 = SelectPositioner(h, select, { style: s.pinned });

// @ts-expect-error -- as above
export const e12 = SelectPositioner(h, select, { style: s.fixed });

// @ts-expect-error -- a display would show a closed popover
export const e13 = SelectContent(h, select, { style: s.shown });

// @ts-expect-error -- the popup scrolls
export const e14 = SelectContent(h, select, { style: s.scrolls });

// @ts-expect-error -- a caller sets what the backdrop paints, not its box
export const e15 = DialogBackdrop(h, dialog, { style: s.fixed });

export const ok15 = DialogBackdrop(h, dialog, { style: s.dim });

// 6. State is upstream's typed values: a misspelt one, or a value it never holds, fails.

// @ts-expect-error -- a misspelt member of the parts
export type E16 = (typeof select)["highlightd"];

// @ts-expect-error -- a transition status @effect/ui-kit never gives
export const e17 = stylex.attrs(dialog.transitionStatus === "leaving" && s.red);

// 7. A drawn element takes the parts of its own component, and every member it reads.

// @ts-expect-error -- a Select's parts have no title
export const e18 = DialogTitle(h, select);

// @ts-expect-error -- the installed Dialog lacks a member DialogContent reads
export const e19 = DialogContent(h, older);

// @ts-expect-error -- an item needs its value
export const e20 = SelectItem(h, select, { label: "Light" });

// 8. Tokens and themes are checked by StyleX's own types.

// @ts-expect-error -- a misspelt token
export type E21 = (typeof color)["fgMutd"];

// @ts-expect-error -- a misspelt knob
export const e22 = stylex.createTheme(palette, { acent: "red" });

// 9. The composite may be `undefined` while the dialog is closed: the caller has to say `?.`.

// @ts-expect-error -- DialogContent draws nothing while the dialog is closed
export const e23 = DialogContent(h, dialog).children("Body");

// 10. What stays @effect/ui-kit's is checked by its own types: props, a part's tag, an element.

export const e24 = Dialog(h, {
  // @ts-expect-error -- a misspelt prop
  props: { opn: true },
  view: () => h.div,
});

// A call, not a binding: a call that fails to check has the type `any`.
// @ts-expect-error -- the popup is a <div>
dialog.popup(h.span);

// @ts-expect-error -- a Button is a <button>
export const e26 = Button(h, { element: h.a });

// What a `style` does take: conditions, lists, falsy values, a dynamic style, a tone, a theme.
export const ok1 = Button(h, {
  style: [s.hover, false, null, [s.wide], s.width(120), s.violet, brand],
});

export const ok2 = SelectContent(h, select, { style: [s.wide, s.violet] });

export const ok3 = DialogContent(h, dialog)?.children("Body");
