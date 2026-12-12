import type { Checkbox } from "../../src/components/checkbox.ts";
import type { DateField } from "../../src/components/date-field.ts";
// The compile-time guarantees of the choice controls, the dates and the display components, as
// guarantees.ts has them for the others: each `@ts-expect-error` fails the typecheck if its line
// starts compiling.
import type * as Component from "effect/ui/Component";
import type { Html } from "effect/ui/html";

import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as avatar from "../../src/components/avatar.css.ts";
import { AvatarRoot, type AvatarParts } from "../../src/components/avatar.ts";
import * as buttonLooks from "../../src/components/button.css.ts";
import { Button } from "../../src/components/button.ts";
import * as calendar from "../../src/components/calendar.css.ts";
import { CalendarContent, type Calendar } from "../../src/components/calendar.ts";
import * as checkbox from "../../src/components/checkbox.css.ts";
import * as datePicker from "../../src/components/date-picker.css.ts";
import { DatePickerContent, type DatePicker } from "../../src/components/date-picker.ts";
import * as inputLooks from "../../src/components/input.css.ts";
import { Input } from "../../src/components/input.ts";
import * as meterLooks from "../../src/components/meter.css.ts";
import { MeterContent, type Meter } from "../../src/components/meter.ts";
import * as popoverLooks from "../../src/components/popover.css.ts";
import * as progress from "../../src/components/progress.css.ts";
import { RadioGroupRadio } from "../../src/components/radio-group.ts";
import * as rangeCalendar from "../../src/components/range-calendar.css.ts";
import * as slider from "../../src/components/slider.css.ts";
import * as switchLooks from "../../src/components/switch.css.ts";
import { SwitchRoot, type SwitchParts } from "../../src/components/switch.ts";
import { ToggleGroupItem, type ToggleGroup } from "../../src/components/toggle-group.ts";
import { Toggle } from "../../src/components/toggle.ts";
import { shadow } from "../../src/design/tokens.css.ts";

declare const h: Html.H<never>;

const s = {
  wide: Look.make({ inlineSize: "100%" }),
  pinned: Look.make({ insetInlineStart: 0 }),
  glowing: Look.make({ boxShadow: shadow.edge }),
  clipped: Look.make({ overflow: "visible" }),
  round: Look.make({ borderRadius: "9999px" }),
};

// 1. A toggle: its looks are those that tell pressed from not, and the caller owns the state.

// @ts-expect-error -- a solid toggle has no pressed look
export const e1 = Toggle(h, { variant: "solid", props: { pressed: true } });

// @ts-expect-error -- the caller owns the pressed state
export const e2 = Toggle(h, { props: {} });

export const ok1 = Toggle(h, { variant: "ghost", props: { pressed: true } });

// 2. A mark's shadow holds its focus ring.

// @ts-expect-error -- a box-shadow would replace the focus ring
Part.override(Recipe.part(checkbox.root), s.glowing);

// @ts-expect-error -- as above, on a switch
Part.override(Recipe.part(switchLooks.root), s.glowing);

// 3. What effect/ui/kit places and sizes is not an override's to set.

// @ts-expect-error -- effect/ui/kit places the thumb along the control
Part.override(Recipe.part(slider.thumb), s.pinned);

// @ts-expect-error -- the indicator's length is the value's
Part.override(Recipe.part(slider.indicator), s.wide);

// @ts-expect-error -- the indicator's width is the value's share of the range
Part.override(Recipe.part(meterLooks.indicator), s.wide);

// @ts-expect-error -- as above, while the value is known
Part.override(Recipe.part(progress.indicator), s.wide);

// @ts-expect-error -- the popover's place is effect/ui/kit's
Part.override(Recipe.part(datePicker.positioner), s.pinned);

// 4. The parts of the right component, and every member a function reads.

declare const checkboxParts: Component.Headless.Parts<typeof Checkbox>;

declare const toggleGroup: Component.Headless.Parts<typeof ToggleGroup>;

declare const meter: Component.Headless.Parts<typeof Meter>;

declare const avatarParts: AvatarParts;

declare const calendarParts: Component.Headless.Parts<typeof Calendar>;

declare const dateField: Component.Headless.Parts<typeof DateField>;

declare const picker: Component.Headless.Parts<typeof DatePicker>;

// @ts-expect-error -- a checkbox's parts are no radio group's
export const e8 = RadioGroupRadio(h, checkboxParts, { value: "a" });

// @ts-expect-error -- an item needs its value
export const e9 = ToggleGroupItem(h, toggleGroup, { disabled: true });

// @ts-expect-error -- an end has no such name
export const e10 = ToggleGroupItem(h, toggleGroup, { value: "a" }, { icon: "left" });

// @ts-expect-error -- a Meter has no days
export const e11 = CalendarContent(h, meter);

// @ts-expect-error -- a date field has no calendar
export const e12 = DatePickerContent(h, dateField, { label: "Due" });

// @ts-expect-error -- a popup needs a name
export const e13 = DatePickerContent(h, picker, {});

export const ok13 = [
  CalendarContent(h, calendarParts),
  DatePickerContent(h, picker, { label: "Due" }),
];

// 5. Closed unions, and what a look owns.

// @ts-expect-error -- no tone has this name
export const e14 = MeterContent(h, meter, { tone: "warning" });

// @ts-expect-error -- no size has this name
export const e15 = AvatarRoot(h, avatarParts, { size: "xl" });

// @ts-expect-error -- the circle clips
Part.override(Recipe.part(avatar.root), s.clipped);

// @ts-expect-error -- the shadow holds the ring
Part.override(Recipe.part(calendar.day), s.glowing);

// @ts-expect-error -- the band rounds the range's ends alone
Part.override(Recipe.part(rangeCalendar.day), s.round);

// 6. A contract per component: an override is made for one element of one component, and no
// other takes it. The gallery's segmented button was read over a switch's rows, which share a
// grant with the button: 47 refusals of elements no app draws. Now it cannot be written.

const segment = Part.override(buttonLooks.parts.button, Look.make({ minInlineSize: 0 }));

export const ok2 = Button(h, { variant: "ghost", style: segment });

declare const switchParts: Pick<
  SwitchParts<never>,
  "root" | "thumb" | "checked" | "disabled" | "readOnly"
>;

// @ts-expect-error -- an override made for the button is no switch's
export const e16 = SwitchRoot(h, switchParts, { style: segment });

// @ts-expect-error -- nor a toggle's, whose grant is the button's
export const e17 = Toggle(h, { props: { pressed: false }, style: segment });

// The same look, made for the switch, is the switch's.
export const ok3 = SwitchRoot(h, switchParts, {
  style: Part.override(switchLooks.parts.root, Look.make({ minInlineSize: 0 })),
});

// Round contracts1: `Input`'s `style` restyles the box it draws, whose key is the component's
// name, and `inputStyle` the `<input>`, whose key is `Input.input`. An override made for the one
// is the other's type error, whose first line names both keys.
const mono = Part.override(inputLooks.parts.input, Look.make({ letterSpacing: "0.05em" }));

const roomy = Part.override(inputLooks.parts.frame, Look.make({ inlineSize: "20rem" }));

const typed = { props: { value: "" } };

export const ok4 = Input(h, { ...typed, inputStyle: mono, style: roomy });

// @ts-expect-error -- an override of the `<input>` is no override of the box
export const e18 = Input(h, { ...typed, style: mono });

// @ts-expect-error -- nor the other way round
export const e19 = Input(h, { ...typed, inputStyle: roomy });

// The box's key is the component's name (round contracts2: mutation E5 keyed it `Input.frame`
// again, and every test passed).
export const frameKey: Part.Key<typeof inputLooks.parts.frame> = "@kutur-kit/effect-ui/Input";

// A popup's arrow on either side is one element of one key: an override made for the block side
// is the inline side's, held to its grant.
export const arrowed: Part.OverrideOf<typeof popoverLooks.parts.arrowInline> = Part.override(
  popoverLooks.parts.arrowBlock,
  Look.make({ zIndex: 1 }),
);
