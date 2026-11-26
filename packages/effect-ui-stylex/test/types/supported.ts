// What `Supported` in src/internal/supported.ts and `withClass` in src/internal/styled.ts must
// accept: each line compiles only while they do. test/errors has what they must reject.
import type { Chained } from "../../src/internal/styled.ts";
import type {
  PartReads,
  Positional,
  Supported,
  Typed,
  WithOptions,
} from "../../src/internal/supported.ts";
import type { Component, View } from "@effect/ui";
import type { SwitchButton, SwitchParts, SwitchSpan } from "@effect/ui-kit";
import type { SwitchStyle, TabsStyle } from "@kutur-kit/effect-ui-stylex";

import { ScrollArea, Slider, Switch, Tabs } from "@effect/ui-kit";

type Parts = Component.Headless.Parts<typeof Tabs>;

type Reads = Readonly<{
  Parts: Readonly<Record<"root", Positional> & Record<"tab", WithOptions<"value">>>;
}>;

// A part and a plain value this release does not know pass through unstyled.
type Grown = Parts & Readonly<{ badge: Parts["root"]; count: number }>;

export const grown: Supported<"Tabs", Readonly<{ Parts: Grown }>, Reads, typeof Tabs> = Tabs;

// A part that takes any element where it took some tags still takes the builder it is given.
type Widened = Omit<Parts, "tab"> & Readonly<{ tab: Parts["panel"] }>;

export const widened: Supported<"Tabs", Readonly<{ Parts: Widened }>, Reads, typeof Tabs> = Tabs;

// The installed parts fit the reads `PartReads` derives from a namespace's `Styles`: positional
// unless said otherwise, and a view function's parts by their own builder types.
type TabsReads = Readonly<{
  Parts: PartReads<
    TabsStyle.Styles,
    Readonly<{ tab: WithOptions<"value">; panel: WithOptions<"value"> }>
  >;
}>;

export const derived: Supported<"Tabs", Readonly<{ Parts: Parts }>, TabsReads, typeof Tabs> = Tabs;

type SwitchReads = Readonly<{
  Parts: PartReads<
    SwitchStyle.Styles,
    Readonly<{ root: Typed<SwitchButton<never>>; thumb: Typed<SwitchSpan<never>> }>
  >;
}>;

export const typed: Supported<
  "Switch",
  Readonly<{ Parts: SwitchParts<never> }>,
  SwitchReads,
  typeof Switch
> = Switch;

// A part that takes two builders, each of which gets a class, fits a read that names the second
// one as a builder: the `<input>` of Slider's thumb and the thumb of ScrollArea's scrollbar.
type SliderReads = Readonly<{ Parts: Readonly<{ thumb: WithOptions<"index", "input"> }> }>;

export const twoBuilders: Supported<
  "Slider",
  Readonly<{ Parts: Component.Headless.Parts<typeof Slider> }>,
  SliderReads,
  typeof Slider
> = Slider;

type ScrollAreaReads = Readonly<{
  Parts: Readonly<{ scrollbar: WithOptions<"orientation" | "keepMounted", "thumb"> }>;
}>;

export const optionalPart: Supported<
  "ScrollArea",
  Readonly<{ Parts: Component.Headless.Parts<typeof ScrollArea> }>,
  ScrollAreaReads,
  typeof ScrollArea
> = ScrollArea;

// `withClass` takes what a part takes and not the options object around it, so a wrapper line
// that hands it the whole argument fails to compile.
type Accepts<Value> = [Value] extends [Chained] ? true : false;

export const builder: Accepts<View.PartTarget<"button">> = true;

export const switchBuilder: Accepts<SwitchSpan<never>> = true;

export const optionsObject: Accepts<
  Readonly<{ element: View.PartTarget<"button">; value: string }>
> = false;
