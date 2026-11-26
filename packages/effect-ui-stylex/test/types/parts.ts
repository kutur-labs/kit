// The parts each namespace's `Styles` covers are the parts @effect/ui-kit gives a view, and the
// parts its entry in `Owns` names are parts of its `Styles`: each line compiles only while they
// are. A part @effect/ui-kit adds would otherwise pass through unstyled, and a part `Owns` names
// that `Styles` lacks would own properties on nothing, with nothing to say so. Add the new part to
// `Styles` and its slot to `styled`, or list it here as passed through.
import type { Join } from "../../src/internal/join.ts";
import type { Owns } from "../../src/internal/owned.ts";
import type { Component } from "@effect/ui";
import type { Dialog, SwitchParts, Tabs } from "@effect/ui-kit";
import type { ButtonStyle, DialogStyle, SwitchStyle, TabsStyle } from "@kutur-kit/effect-ui-stylex";

// The parts of a parts object: its functions, without the plain values of its state.
type PartsOf<Parts> = {
  [Name in keyof Parts & string]: Parts[Name] extends (
    ...args: ReadonlyArray<never>
  ) => object | undefined
    ? Name
    : never;
}[keyof Parts & string];

// `true` while every part the component's entry in `Owns` names is a key of `Styles`. A view
// function that returns its element has no parts object, so this is its whole check.
type OwnsOnly<Name extends keyof Owns, Styles> = [Exclude<keyof Owns[Name], keyof Styles>] extends [
  never,
]
  ? true
  : `Owns.${Name} names ${Join<Exclude<keyof Owns[Name], keyof Styles> & string, " and ">}, which Styles does not have.`;

// `true` while `Parts` has exactly the parts `Styles` names and the ones passed through unstyled.
// `SecondBuilders` names the keys of `Styles` that are no part: each styles the second builder of
// a part that takes two, such as the `<input>` inside a Slider's thumb.
type Covers<
  Name extends keyof Owns,
  Parts,
  Styles,
  PassedThrough extends string = never,
  SecondBuilders extends keyof Styles & string = never,
> = [Exclude<PartsOf<Parts>, keyof Styles | PassedThrough>] extends [never]
  ? [Exclude<keyof Styles & string, PartsOf<Parts> | SecondBuilders>] extends [never]
    ? OwnsOnly<Name, Styles>
    : `Styles names ${Join<Exclude<keyof Styles & string, PartsOf<Parts> | SecondBuilders>, " and ">}, which @effect/ui-kit no longer has. A key for a part's second builder goes in SecondBuilders.`
  : `@effect/ui-kit added ${Join<Exclude<PartsOf<Parts>, keyof Styles | PassedThrough>, " and ">}, which Styles does not cover.`;

export const button: OwnsOnly<"Button", ButtonStyle.Styles> = true;

// initialFocus and finalFocus mark an element of the app's or another part's, which that part's
// styles reach.
export const dialog: Covers<
  "Dialog",
  Component.Headless.Parts<typeof Dialog>,
  DialogStyle.Styles,
  "initialFocus" | "finalFocus"
> = true;

export const switchParts: Covers<"Switch", SwitchParts<never>, SwitchStyle.Styles> = true;

export const tabs: Covers<"Tabs", Component.Headless.Parts<typeof Tabs>, TabsStyle.Styles> = true;

// A part that takes two builders has a `Styles` key for each, and the second is no part.
type TwoBuilders = Readonly<{
  thumb: (options: Readonly<{ element: object; input: object }>) => object;
}>;

type TwoBuilderStyles = Readonly<{ thumb?: object; input?: object }>;

export const secondBuilder: Covers<"Button", TwoBuilders, TwoBuilderStyles, never, "input"> = true;
