// The compile-time guarantees of the choice controls, as in guarantees.ts: each
// `@ts-expect-error` fails the typecheck if its line starts compiling, and the `ok` lines beside
// them are the same call written correctly.

import type { SwitchParts } from "../../src/components/switch.ts";
import type * as Component from "effect/ui/Component";
import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";

import { CheckboxRoot, type Checkbox } from "../../src/components/checkbox.ts";
import { RadioGroupRadio, type RadioGroup } from "../../src/components/radio-group.ts";
import { SliderIndicator, SliderThumb, type Slider } from "../../src/components/slider.ts";
import { SwitchRoot, SwitchThumb } from "../../src/components/switch.ts";
import { ToggleGroupItem, type ToggleGroup } from "../../src/components/toggle-group.ts";
import { Toggle } from "../../src/components/toggle.ts";
import { layers } from "../../src/design/tokens.stylex.ts";

declare const h: Html.H<never>;

declare const checkbox: Component.Headless.Parts<typeof Checkbox>;

declare const radioGroup: Component.Headless.Parts<typeof RadioGroup>;

declare const slider: Component.Headless.Parts<typeof Slider>;

declare const toggleGroup: Component.Headless.Parts<typeof ToggleGroup>;

declare const parts: SwitchParts<never>;

const s = stylex.create({
  glowing: { boxShadow: "0 0 8px red" },
  edged: { [layers.edge]: "0 0 8px red" },
  pinned: { left: 0 },
  moved: { marginInlineStart: 0 },
  wide: { inlineSize: "100%" },
  red: { color: "red" },
});

// 1. A toggle is outlined or ghost: a solid or soft control has no look that tells pressed apart.

// @ts-expect-error -- a solid toggle has no pressed look
export const e1 = Toggle(h, { variant: "solid", props: { pressed: true } });

// @ts-expect-error -- the caller owns the pressed state
export const e2 = Toggle(h, { props: {} });

export const ok2 = Toggle(h, { variant: "ghost", icon: "only", props: { pressed: true } });

// 2. A mark's shadow holds its focus ring and its edge: a style sets `layers.edge`.

// @ts-expect-error -- a box-shadow would replace the focus ring
export const e3 = CheckboxRoot(h, checkbox, { style: s.glowing });

// @ts-expect-error -- as above, on a switch
export const e4 = SwitchRoot(h, parts, { style: s.glowing });

export const ok4 = SwitchRoot(h, parts, { style: s.edged });

// 3. What effect/ui/kit places, and what the look moves, a style cannot set.

// @ts-expect-error -- effect/ui/kit places the thumb from the left
export const e5 = SliderThumb(h, slider, { input: h.input }, { style: s.pinned });

// @ts-expect-error -- the indicator's length is the value's
export const e6 = SliderIndicator(h, slider, { style: s.wide });

// @ts-expect-error -- the thumb slides along its start margin
export const e7 = SwitchThumb(h, parts, { style: s.moved });

export const ok7 = SliderThumb(h, slider, { input: h.input, index: 1 }, { style: s.red });

// 4. A drawn element takes the parts of its own component, and the item it draws.

// @ts-expect-error -- a checkbox's parts are no radio group's
export const e8 = RadioGroupRadio(h, checkbox, { value: "a" });

// @ts-expect-error -- an item needs its value
export const e9 = ToggleGroupItem(h, toggleGroup, { disabled: true });

// @ts-expect-error -- an end has no such name
export const e10 = ToggleGroupItem(h, toggleGroup, { value: "a" }, { icon: "left" });

export const ok10 = RadioGroupRadio(h, radioGroup, { value: "a", readOnly: true });
